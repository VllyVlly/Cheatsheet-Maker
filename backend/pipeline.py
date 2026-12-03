from backend.latex.assembler import assemble_latex, compile_latex
from backend.latex.settings import FormatSettings
from backend.parsing.classifier import classify_gemini
from backend.parsing.parser import organize_parsed, parse_pdf
from backend.parsing.summarizer import summarizer_gemini


def generate_cheatsheet(client, file_bytes,
                        settings=FormatSettings(), output_name="cheatsheet", 
                        extra_classifier="", extra_summarizer="", output_dir="output"):
    parsed = parse_pdf(file_bytes) 
    print("parsed chars:", len(parsed))  
    classified = classify_gemini(client, parsed, extra_prompt=extra_classifier)
    summarized = summarizer_gemini(client, classified, extra_prompt=extra_summarizer)
    organized = organize_parsed(summarized)
    latex = assemble_latex(organized, settings)
    pdf_path = compile_latex(latex, output_dir=output_dir, filename=output_name)
    if pdf_path is None:
        raise RuntimeError("LaTeX compilation failed")
    return pdf_path

