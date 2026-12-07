# Cheatsheet Maker

Turn lecture materials into a condensed, one-page LaTeX cheatsheet for exams.

Upload lecture notes or slides, and the app extracts the key definitions, theorems, formulas and examples, shortens the wording while keeping the math intact, and compiles a print-ready PDF based on your format settings.

> **Status: work in progress.** A local Flask and React flow is available for testing one PDF at a time. See [Run the local web app](#run-the-local-web-app).

## How it works

```mermaid
flowchart LR
    A[Lecture file<br/>PDF / DOCX / PPTX] --> B[Parse<br/>Docling or liteparse]
    B --> C[Classify<br/>Gemini]
    C --> D[Summarize<br/>Gemini]
    D --> E[Organize<br/>by section]
    E --> F[Assemble LaTeX<br/>code templates]
    F --> G[Compile<br/>Tectonic]
    G --> H[One-page PDF]
```

1. **Parse.** The lecture file is converted to Markdown, with OCR for scanned pages.
2. **Classify.** Gemini splits the text into typed items (`definition`, `theorem`, `example`, `formula`, `explanation`), each with a section name.
3. **Summarize.** A second Gemini call shortens definitions, examples and explanations. Formulas and theorems are left untouched, and math inside sentences is preserved exactly.
4. **Assemble.** Plain Python code (not an LLM) builds the LaTeX file from the items and the format settings.
5. **Compile.** Tectonic compiles the `.tex` file into a PDF.

## Design decisions

- **The LLM extracts, code writes the LaTeX.** LLMs sometimes produce invalid syntax, so the model only returns structured data. A deterministic assembler generates the LaTeX, which keeps the output compilable.
- **One owner for math delimiters.** `formula` items contain raw math, and the assembler adds the `$...$`. Prose items carry inline `$...$` from the model. Two components adding delimiters caused compile errors earlier.
- **Escaping.** `escape_latex()` sanitizes plain text but skips math segments.
- **Structured output.** Gemini responses are constrained by a Pydantic schema (`ExtractedItem`), so the rest of the pipeline works with typed objects.

## Status

| Component | State |
| --- | --- |
| Document parsing (Docling, with OCR) | Working, but slow |
| Fast parsing alternative (liteparse) | Being evaluated |
| Classification (Gemini) | Working |
| Summarization (Gemini) | Working |
| LaTeX assembly and PDF compile | Working |
| Format settings (font size, columns, orientation, margin) | Working |
| Retry handling, quota handling and caching for LLM calls | Planned |
| Content settings (choose which sections and items to include) | Planned |
| Flask API for a single PDF | Local testing |
| React upload, settings, and result screens | Local testing |
| Async jobs and live stage progress | Planned |

## Tech stack

| Tool | Why it's used |
| --- | --- |
| Python | Pipeline language, and the ecosystem for document parsing and LLMs |
| [Docling](https://github.com/docling-project/docling) | Layout-aware parsing of PDF, DOCX and PPTX, with OCR |
| [liteparse](https://github.com/run-llama/liteparse) | Fast, rule-based parsing, evaluated as a quick mode |
| [Gemini API](https://ai.google.dev/gemini-api/docs) | Classification and summarization, with structured JSON output |
| Pydantic | Schemas for LLM output and format settings |
| [Tectonic](https://tectonic-typesetting.github.io) | Self-contained LaTeX engine, easy to call from code |
| Flask and React | Local API and web interface for testing the pipeline |

## Getting started

### Prerequisites

- Python 3.10 or newer
- [Tectonic](https://tectonic-typesetting.github.io) installed and on your `PATH`
- A [Gemini API key](https://ai.google.dev/gemini-api/docs/get-started) for command-line use. The web app asks for a key in the browser when you generate.
- Optional: LibreOffice, if you use liteparse with PPTX or DOCX files

### Install and run

```bash
git clone <your-repo-url>
cd cheatsheet-maker

python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

export GEMINI_API_KEY="your-key-here"
```

Set the input file path in `main.py`, then run:

```bash
python main.py
```

The result is written to `output/cheatsheet.pdf`.

### Run the local web app

Start Flask from the repository root:

```powershell
python -m backend.app
```

In a second terminal, start the Vite frontend:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite. The web flow accepts one PDF up to 25 MB,
supports layout settings and optional prompts, and returns a PDF preview plus
PDF and LaTeX downloads. Paste a Gemini API key into the form; the browser sends
it to Flask in the `X-Gemini-API-Key` request header with each generation
request. The app does not deliberately store or log the key. Flask receives and uses it
in memory, so only enter a key into a server you trust. For a public deployment,
use HTTPS and explain this handling to users. Gemini usage and applicable
quotas or charges belong to the key owner.

Generation is synchronous; the loading screen shows elapsed time but does not
receive live pipeline progress. Generated files are saved under `output/`.

## Project structure

```
.
├── main.py                 # command-line pipeline entry point
├── backend/
│   ├── app.py              # Flask upload and download routes
│   ├── pipeline.py         # parsing, Gemini, LaTeX generation
│   ├── parsing/            # PDF extraction and Gemini prompts
│   └── latex/              # format settings, assembly, Tectonic compile
├── frontend/               # React/Vite local web interface
├── requirements.txt        # Python dependencies
└── output/                 # generated .tex and .pdf files
```

## Known limitations

- Formulas extracted from PDFs can be garbled, especially equations from slides. This is the main quality issue.
- A full run takes minutes with Docling, mostly in parsing and OCR.
- Free-tier Gemini quotas are easy to exhaust while testing, and there is no caching yet.
- DOCX and PPTX inputs are not fully tested.

## PDF parsing profile

Profiled on 2026-12-07 in the project's WSL environment (Python 3.12.3,
Docling 2.127.0, PyMuPDF 1.28.2). Each PDF was passed to `parse_pdf(...,
use_ocr=True)`. Timings cover parsing only; Gemini and LaTeX compilation are not
included. The first PDF run populated the local Docling model cache, and its
repeat run used that cache in the same process. The other PDFs were attempted
after the model files had been cached. Python startup is excluded.

| PDF | Pages | Pages routed to Docling by the math heuristic | First parse attempt | Repeat parse in same process |
| --- | ---: | ---: | --- | --- |
| `21 - Cost of Capital.pdf` | 33 | 1 | Completed in 725.222 s: PyMuPDF text extraction 0.425 s; Docling 724.594 s; other parser overhead 0.203 s. Output: 15,133 characters. This includes the initial model download and initialization. | Completed in 1.776 s: PyMuPDF 0.069 s; Docling 1.589 s; other overhead 0.119 s. Output: 15,133 characters. |
| `ECO3121_2026_Lecture18_HuaipingYuan.pdf` | 35 | 21 | Failed with CUDA out of memory on the fifth page routed to Docling. | Not run; the first attempt failed. |
| `Lecture17.pdf` | 42 | 33 | Failed with CUDA out of memory on the twelfth page routed to Docling. | Not run; the first attempt failed. |

All three PDFs contained selectable text on every page, so the OCR branch was
not exercised. Math-flagged pages are sent to the no-OCR Docling converter;
other text pages are extracted directly with PyMuPDF.

The successful sample shows that ordinary PyMuPDF text extraction is quick and
that a warm Docling conversion of one math-heavy page took about 1.6 seconds.
However, parsing is currently done as a separate Docling conversion for each
math-flagged page. The two longer samples ran out of CUDA memory partway
through, so this profile does not establish a successful full-document time
for them. It does show that the current page-by-page Docling approach can fail
on larger math-heavy PDFs in this environment. These are local measurements,
not general performance guarantees.

## Roadmap

1. Retry logic for temporary Gemini errors, a clear failure for exhausted daily quotas, and caching of parsed and LLM results.
2. Parser modes: a fast default and a high-quality option for difficult files.
3. Content settings for choosing which sections and item types go on the sheet.
4. FastAPI backend with an async job pattern and progress status.
5. Async job progress and deployment hardening for the web app.

## License

To be decided.

## Acknowledgements

Built with [Docling](https://github.com/docling-project/docling), [liteparse](https://github.com/run-llama/liteparse), the [Gemini API](https://ai.google.dev/gemini-api/docs) and [Tectonic](https://tectonic-typesetting.github.io).
