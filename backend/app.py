from concurrent.futures import ThreadPoolExecutor
import json
import re
from pathlib import Path
from threading import Lock
from time import time
from uuid import uuid4

from flask import Flask, jsonify, request, send_from_directory, url_for
from flask_cors import CORS
from pydantic import ValidationError

from backend.latex.settings import FormatSettings
from backend.pipeline import generate_cheatsheet, reorder_sections, render_cheatsheet


app = Flask(__name__)
app.config["MAX_FILE_SIZE"] = 25 * 1024 * 1024
app.config["MAX_CONTENT_LENGTH"] = app.config["MAX_FILE_SIZE"] + 1024 * 1024
app.config["OUTPUT_DIRECTORY"] = Path(__file__).resolve().parent.parent / "output"
CORS(app, origins=["http://localhost:5173", "http://127.0.0.1:5173"])

_generation_worker = ThreadPoolExecutor(max_workers=1)
_jobs = {}
_jobs_lock = Lock()
_active_job_id = None
_job_retention_seconds = 60 * 60


def _update_job(job_id, **updates):
    with _jobs_lock:
        job = _jobs.get(job_id)
        if job is not None:
            job.update(updates)
            job["updated_at"] = time()


def _section_summary(sections, section_order):
    return [
        {"title": title, "item_count": len(sections[title])}
        for title in section_order
    ]


def _run_generation(
    job_id,
    api_key,
    documents,
    settings,
    output_name,
    classifier_prompt,
    summarizer_prompt,
    output_directory,
    use_ocr,
):
    global _active_job_id

    _update_job(job_id, status="running", stage="parsing",
                detail="Starting document parsing")

    def report_progress(progress):
        updates = {"current": None, "total": None, "unit": None}
        updates.update(progress)
        _update_job(job_id, **updates)

    try:
        from google import genai

        with genai.Client(api_key=api_key) as client:
            generated = generate_cheatsheet(
                client,
                documents,
                settings=settings,
                output_name=output_name,
                extra_classifier=classifier_prompt,
                extra_summarizer=summarizer_prompt,
                output_dir=str(output_directory),
                use_ocr=use_ocr,
                progress_callback=report_progress,
            )

        _update_job(job_id, status="succeeded", stage="complete",
                    detail="Your cheatsheet is ready", current=None, total=None,
                    unit=None, output_name=output_name,
                    sections=generated.sections,
                    settings=settings,
                    section_order=list(generated.sections))
    except Exception as error:
        safe_error = str(error).replace(api_key, "[redacted]")
        app.logger.error("Cheatsheet generation failed: %s", safe_error)
        provider_status = (
            getattr(error, "status_code", None)
            or getattr(error, "code", None)
        )
        if provider_status in (401, 403):
            message = "Gemini rejected this API key. Check that it is valid and enabled for the Gemini API."
        elif provider_status == 429:
            message = "Gemini rate limit or quota reached. Check the key owner’s Gemini usage limits."
        else:
            message = "Generation failed. Check the Flask logs for details."
        _update_job(job_id, status="failed", stage="failed", detail=message,
                    current=None, total=None, unit=None, error=message)
    finally:
        # The key is only held by this worker while generation is running.
        del api_key
        with _jobs_lock:
            if _active_job_id == job_id:
                _active_job_id = None


def _remove_expired_jobs():
    cutoff = time() - _job_retention_seconds
    with _jobs_lock:
        expired = [
            job_id for job_id, job in _jobs.items()
            if job.get("status") in {"succeeded", "failed"}
            and job.get("updated_at", 0) < cutoff
        ]
        for job_id in expired:
            del _jobs[job_id]


@app.post("/api/generate")
@app.post("/generate")
def generate():
    global _active_job_id

    with _jobs_lock:
        if _active_job_id is not None:
            return jsonify({
                "error": "A generation is already in progress. Try again when it finishes."
            }), 409

    uploads = [
        upload
        for upload in request.files.getlist("files")
        if upload and upload.filename
    ]
    if not uploads:
        return jsonify({"error": "Choose at least one file."}), 400

    allowed_extensions = {".pdf", ".docx", ".pptx"}
    max_file_size = app.config["MAX_FILE_SIZE"]
    documents = []

    for upload in uploads:
        filename = upload.filename
        extension = Path(filename).suffix.lower()

        if extension not in allowed_extensions:
            return jsonify({
                "error": f"{filename}: choose a PDF, DOCX, or PPTX file."
            }), 400

        contents = upload.stream.read(max_file_size + 1)

        if not contents:
            return jsonify({"error": f"{filename} is empty."}), 400

        if len(contents) > max_file_size:
            return jsonify({
                "error": f"{filename} exceeds the 25 MB per-file limit."
            }), 400

        documents.append((filename, contents))

    
    try:
        settings = FormatSettings.model_validate(json.loads(request.form.get("settings", "{}")))
    except (json.JSONDecodeError, ValidationError, TypeError):
        return jsonify({
            "error": "Check your settings: choose 1–4 columns, a supported font size, portrait or landscape, A4 or Letter paper, a detail level, and a positive margin such as 1in."
        }), 400
    if not settings.included_content:
        return jsonify({"error": "Include at least one content type."}), 400

    use_ocr_value = request.form.get("use_ocr", "true").strip().lower()
    if use_ocr_value not in {"true", "false"}:
        return jsonify({"error": "The use_ocr setting must be true or false."}), 400
    use_ocr = use_ocr_value == "true"

    classifier_prompt = request.form.get("classifier_prompt", "")
    summarizer_prompt = request.form.get("summarizer_prompt", "")
    if not isinstance(classifier_prompt, str) or not isinstance(summarizer_prompt, str):
        return jsonify({"error": "Custom prompts must be text."}), 400
    if max(len(classifier_prompt), len(summarizer_prompt)) > 10000:
        return jsonify({"error": "Keep each custom prompt at or below 10,000 characters."}), 400

    api_key = request.headers.get("X-Gemini-API-Key", "").strip()
    if not api_key:
        return jsonify({"error": "Enter your Gemini API key before generating."}), 401

    output_name = uuid4().hex
    job_id = uuid4().hex
    output_directory = Path(app.config["OUTPUT_DIRECTORY"])
    output_directory.mkdir(parents=True, exist_ok=True)

    _remove_expired_jobs()
    with _jobs_lock:
        # Recheck after reading and validating the upload to handle simultaneous submissions.
        if _active_job_id is not None:
            return jsonify({
                "error": "A generation is already in progress. Try again when it finishes."
            }), 409

        now = time()
        _jobs[job_id] = {
            "job_id": job_id,
            "status": "queued",
            "stage": "queued",
            "detail": "Generation is starting",
            "current": None,
            "total": None,
            "unit": None,
            "created_at": now,
            "updated_at": now,
        }
        _active_job_id = job_id
        try:
            _generation_worker.submit(
                _run_generation,
                job_id,
                api_key,
                documents,
                settings,
                output_name,
                classifier_prompt,
                summarizer_prompt,
                output_directory,
                use_ocr,
            )
        except RuntimeError:
            del _jobs[job_id]
            _active_job_id = None
            return jsonify({"error": "The generation worker is unavailable."}), 503

    return jsonify({"job_id": job_id}), 202


@app.get("/api/jobs/<job_id>")
def get_job(job_id):
    if not re.fullmatch(r"[0-9a-f]{32}", job_id):
        return jsonify({"error": "Job not found."}), 404

    _remove_expired_jobs()
    with _jobs_lock:
        job = _jobs.get(job_id)
        if job is None:
            return jsonify({"error": "Job not found or expired."}), 404
        response = {
            "job_id": job["job_id"],
            "status": job["status"],
            "stage": job["stage"],
            "detail": job["detail"],
            "current": job.get("current"),
            "total": job.get("total"),
            "unit": job.get("unit"),
        }
        if job["status"] == "failed":
            response["error"] = job["error"]
        elif job["status"] == "succeeded":
            output_name = job["output_name"]
            response["pdf_url"] = url_for("download", filename=f"{output_name}.pdf")
            response["tex_url"] = url_for("download", filename=f"{output_name}.tex")
            response["section_order"] = job["section_order"]
            response["sections"] = _section_summary(
                job["sections"], job["section_order"]
            )

    return jsonify(response)


@app.post("/api/jobs/<job_id>/reorder")
def reorder_job(job_id):
    global _active_job_id

    if not re.fullmatch(r"[0-9a-f]{32}", job_id):
        return jsonify({"error": "Job not found."}), 404

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Send a JSON object with section_order."}), 400

    _remove_expired_jobs()
    with _jobs_lock:
        job = _jobs.get(job_id)
        if job is None:
            return jsonify({"error": "Job not found or expired."}), 404
        if job.get("status") != "succeeded":
            return jsonify({"error": "Wait for generation to finish before reordering sections."}), 409
        if _active_job_id is not None:
            return jsonify({"error": "Another generation or render is in progress. Try again when it finishes."}), 409

        try:
            ordered_sections = reorder_sections(
                job["sections"], data.get("section_order")
            )
        except ValueError as error:
            return jsonify({"error": str(error)}), 400

        settings = job["settings"]
        output_directory = Path(app.config["OUTPUT_DIRECTORY"])
        output_name = uuid4().hex
        _active_job_id = job_id

    try:
        render_cheatsheet(
            ordered_sections,
            settings=settings,
            output_name=output_name,
            output_dir=str(output_directory),
        )
    except Exception as error:
        app.logger.error("Section reorder render failed: %s", error)
        return jsonify({"error": "Could not rebuild the PDF. Check the Flask logs for details."}), 500
    else:
        section_order = list(ordered_sections)
        _update_job(
            job_id,
            output_name=output_name,
            section_order=section_order,
        )
    finally:
        with _jobs_lock:
            if _active_job_id == job_id:
                _active_job_id = None

    return jsonify({
        "pdf_url": url_for("download", filename=f"{output_name}.pdf"),
        "tex_url": url_for("download", filename=f"{output_name}.tex"),
        "section_order": section_order,
        "sections": _section_summary(ordered_sections, section_order),
    })


@app.get("/api/downloads/<filename>")
def download(filename):
    if not re.fullmatch(r"[0-9a-f]{32}\.(pdf|tex)", filename):
        return jsonify({"error": "File not found."}), 404

    extension = Path(filename).suffix
    return send_from_directory(
        app.config["OUTPUT_DIRECTORY"],
        filename,
        mimetype="application/pdf" if extension == ".pdf" else "application/x-tex",
        as_attachment=request.args.get("download") == "1" or extension == ".tex",
        download_name=f"cheatsheet{extension}",
        max_age=0,
    )


@app.errorhandler(413)
def upload_too_large(_error):
    return jsonify({"error": "Keep each uploaded file under 25 MB and the combined upload within the request limit."}), 413


if __name__ == "__main__":
    app.run(host="127.0.0.1", debug=False)
