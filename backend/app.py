import json
import re
from pathlib import Path
from uuid import uuid4

from flask import Flask, jsonify, request, send_from_directory, url_for
from flask_cors import CORS
from pydantic import ValidationError

from backend.latex.settings import FormatSettings
from backend.pipeline import generate_cheatsheet


app = Flask(__name__)
app.config["MAX_FILE_SIZE"] = 25 * 1024 * 1024
app.config["MAX_CONTENT_LENGTH"] = app.config["MAX_FILE_SIZE"] + 1024 * 1024
app.config["OUTPUT_DIRECTORY"] = Path(__file__).resolve().parent.parent / "output"
CORS(app, origins=["http://localhost:5173", "http://127.0.0.1:5173"])


@app.post("/api/generate")
@app.post("/generate")
def generate():
    uploaded_file = request.files.get("file")
    if uploaded_file is None or not uploaded_file.filename:
        return jsonify({"error": "Choose a PDF file before generating."}), 400

    if Path(uploaded_file.filename).suffix.lower() != ".pdf":
        return jsonify({"error": "Choose a PDF file."}), 400

    contents = uploaded_file.stream.read(app.config["MAX_FILE_SIZE"] + 1)
    if not contents:
        return jsonify({"error": "The selected PDF is empty."}), 400
    if len(contents) > app.config["MAX_FILE_SIZE"]:
        return jsonify({"error": "Choose a PDF no larger than 25 MB."}), 400

    try:
        settings = FormatSettings.model_validate(json.loads(request.form.get("settings", "{}")))
    except (json.JSONDecodeError, ValidationError, TypeError):
        return jsonify({
            "error": "Check your format settings: choose 1–4 columns, a supported font size, portrait or landscape, and a positive margin such as 1in."
        }), 400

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
    output_directory = Path(app.config["OUTPUT_DIRECTORY"])
    output_directory.mkdir(parents=True, exist_ok=True)

    try:
        from google import genai

        with genai.Client(api_key=api_key) as client:
            pdf_path = generate_cheatsheet(
                client,
                contents,
                settings=settings,
                output_name=output_name,
                extra_classifier=classifier_prompt,
                extra_summarizer=summarizer_prompt,
                output_dir=str(output_directory),
            )
    except Exception as error:
        safe_error = str(error).replace(api_key, "[redacted]")
        app.logger.error("Cheatsheet generation failed: %s", safe_error)
        provider_status = getattr(error, "status_code", None) or getattr(error, "code", None)
        if provider_status in (401, 403):
            return jsonify({"error": "Gemini rejected this API key. Check that it is valid and enabled for the Gemini API."}), 401
        if provider_status == 429:
            return jsonify({"error": "Gemini rate limit or quota reached. Check the key owner’s Gemini usage limits."}), 429
        return jsonify({"error": "Generation failed. Check the Flask logs for details."}), 500

    return jsonify({
        "pdf_url": url_for("download", filename=f"{output_name}.pdf"),
        "tex_url": url_for("download", filename=f"{output_name}.tex"),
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
    return jsonify({"error": "Choose a PDF no larger than 25 MB."}), 413


if __name__ == "__main__":
    app.run(host="127.0.0.1", debug=False)
