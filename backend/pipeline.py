from backend.latex.assembler import assemble_latex, compile_latex
from backend.latex.settings import FormatSettings
from backend.parsing.classifier import classify_gemini
from backend.parsing.parser import organize_parsed, parse_pdf, parse_other
from backend.parsing.summarizer import summarizer_gemini
from pathlib import Path

def generate_cheatsheet(
    client,
    documents,
    settings=FormatSettings(),
    output_name="cheatsheet",
    extra_classifier="",
    extra_summarizer="",
    output_dir="output",
    use_ocr=True,
    progress_callback=None,
):
    parsed_sections = []
    document_total = len(documents)

    for document_index, (filename, file_bytes) in enumerate(documents, start=1):
        if progress_callback:
            progress_callback({
                "stage": "parsing",
                "detail": f"Parsing document {document_index} of {document_total}: {filename}",
                "current": document_index,
                "total": document_total,
                "unit": "documents",
            })

        parsed_text = parse_document(
            file_bytes,
            filename,
            use_ocr=use_ocr,
            progress_callback=progress_callback,
        )

        if not parsed_text or not parsed_text.strip():
            raise ValueError(f"No text could be extracted from {filename}.")

        parsed_sections.append(
            f"===== Source document: {filename} =====\n{parsed_text}"
        )

    if progress_callback:
        progress_callback({"stage": "classifying", "detail": "Classifying extracted content"})

    parsed = "\n\n".join(parsed_sections)
    print("parsed chars:", len(parsed))

    classified = classify_gemini(
        client, parsed, extra_prompt=extra_classifier
    )
    included_content = set(settings.included_content)
    classified = [
        item for item in classified
        if item.type.value in included_content
    ]
    if progress_callback:
        progress_callback({"stage": "summarizing", "detail": "Summarizing selected content"})

    summarized = summarizer_gemini(
        client,
        classified,
        extra_prompt=extra_summarizer,
        detail_level=settings.detail_level,
    )
    if progress_callback:
        progress_callback({"stage": "assembling", "detail": "Preparing the cheatsheet layout"})

    organized = organize_parsed(summarized)
    latex = assemble_latex(organized, settings)

    if progress_callback:
        progress_callback({"stage": "compiling", "detail": "Compiling the PDF"})

    pdf_path = compile_latex(
        latex, output_dir=output_dir, filename=output_name
    )
    if pdf_path is None:
        raise RuntimeError("LaTeX compilation failed")

    return pdf_path

def parse_document(file_bytes, filename, use_ocr=True, progress_callback=None):
    extension = Path(filename).suffix.lower()

    if extension == ".pdf":
        return parse_pdf(
            file_bytes,
            use_ocr=use_ocr,
            progress_callback=progress_callback,
            filename=filename,
        )

    if extension in {".docx", ".pptx"}:
        return parse_other(file_bytes, filename)

    raise ValueError(f"Unsupported file type: {extension}")
