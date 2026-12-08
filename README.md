# Cheatsheet Maker

Cheatsheet Maker turns lecture PDFs, Word documents, and PowerPoint files into a compact LaTeX-generated study sheet. It uses Docling and PyMuPDF to extract text, Gemini to classify and summarize it, and Tectonic to compile the final PDF.

> **Status: portfolio MVP in progress.** The local Flask and React app supports multiple documents, generation progress, format and content settings, section reordering, a PDF preview, and PDF/LaTeX downloads. Parsing speed and reliability remain active limitations.

## Features

- Upload one or more PDF, DOCX, or PPTX files.
- Choose whether OCR is used for image-only PDF pages.
- Select content types: definitions, theorems, examples, formulas, and explanations.
- Set detail level, paper size, font size, columns, orientation, and margins.
- Add optional instructions for Gemini classification and summarization.
- View generation stages and parsing page/document counts while a job runs.
- Reorder generated sections, then rebuild the PDF and `.tex` without rerunning parsing or Gemini.
- Preview and download the PDF; download the editable LaTeX source.
- Supply a Gemini API key for each generation through the browser (BYOK).

## How generation works

```mermaid
flowchart LR
    A[PDF / DOCX / PPTX files] --> B[Extract text]
    B --> C[Classify with Gemini]
    C --> D[Filter and summarize]
    D --> E[Group by section]
    E --> F[Assemble LaTeX]
    F --> G[Compile with Tectonic]
    G --> H[PDF and LaTeX downloads]
```

1. **Extract.** PDF text is read with PyMuPDF. Pages that look math-heavy are sent individually to Docling for formula-aware extraction. DOCX and PPTX files are parsed with Docling. OCR can be enabled for PDF pages with no selectable text.
2. **Classify.** Gemini returns structured items marked as `definition`, `theorem`, `example`, `formula`, or `explanation`, with a section title.
3. **Filter and summarize.** The selected item types are retained. Gemini shortens prose according to the selected detail level while formulas and theorems are intended to remain unchanged.
4. **Assemble and compile.** Python builds the LaTeX from the structured items and settings. Tectonic compiles it to PDF. The page may overflow to multiple pages depending on the amount of content and selected layout.

The section reorder action changes the order in which sections flow through the document. It does not provide arbitrary drag-and-drop placement at exact page coordinates.

## Run locally

### Requirements

- Python 3.10 or newer
- Node.js and npm
- [Tectonic](https://tectonic-typesetting.github.io) available on `PATH`
- A [Gemini API key](https://ai.google.dev/gemini-api/docs/get-started)
- A working CUDA setup for the current Docling PDF converter, which explicitly selects CUDA

### Install dependencies

From the repository root:

```bash
python -m venv .venv
```

Activate the environment, then install Python dependencies:

```bash
# macOS / Linux
source .venv/bin/activate
pip install -r requirements.txt
```

```powershell
# Windows PowerShell
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Install the frontend dependencies:

```bash
cd frontend
npm ci
```

### Start the web app

In one terminal, from the repository root:

```bash
python -m backend.app
```

In another terminal:

```bash
cd frontend
npm run dev
```

Open the local address printed by Vite. Vite proxies `/api` requests to Flask on `127.0.0.1:5000`.

### Run the command-line pipeline

Set `GEMINI_API_KEY` in the environment, then run:

```bash
python main.py path/to/lecture.pdf
```

The CLI currently accepts one input file and writes `output/cheatsheet.pdf` and its `.tex` source.

## Web flow and API

The browser submits files as repeated `files` fields in a multipart request. Each file must be at most 25 MiB. The frontend keeps the combined files under 25 MiB to leave room for request fields; Flask limits the full request body to 26 MiB.

Generation runs as an in-memory job:

1. `POST /api/generate` validates the request, starts the job, and returns `202` with a `job_id`.
2. `GET /api/jobs/<job_id>` reports the status, stage, and available page/document progress. On success it returns PDF and LaTeX URLs plus section titles and item counts.
3. `POST /api/jobs/<job_id>/reorder` accepts `{"section_order": ["Section A", "Section B"]}`. The server validates the order and recompiles from the saved structured content.
4. `GET /api/downloads/<filename>` serves the generated PDF or `.tex` file.

The job store and its organized content live in Flask process memory. Completed job records are eligible for removal after one hour when the server next checks for expired jobs. Restarting Flask clears job state. Only one generation or reorder render can run at a time in this process. This setup is intended for local testing and a portfolio MVP, not multi-worker production hosting.

## API key and data handling

The web app sends the user-provided key in the `X-Gemini-API-Key` header for generation. Flask uses it in memory to create the Gemini client; the job record does not retain it. The frontend does not save it to browser storage. Uploaded files are parsed by Flask, and extracted text is sent to Gemini. Reordering sections does not require another Gemini call or the API key.

Only enter a key into a server you trust. This local MVP has no user authentication or production deployment hardening. A public deployment would need HTTPS, clear data-handling guidance, and a deliberate job/storage design. Gemini quotas and charges apply to the key owner.

## Current implementation status

| Area | Current state |
| --- | --- |
| PDF parsing | PyMuPDF text extraction with per-page Docling conversion for math-heavy or scanned pages; slow and can exhaust CUDA memory |
| DOCX/PPTX parsing | Docling converter is configured; representative-file reliability and speed still need evaluation |
| OCR control | Frontend toggle is connected to PDF parsing |
| Gemini classification and summarization | Implemented with structured responses; retries handle server overloads, but there is no result cache |
| Content/layout settings | Frontend controls are connected to the Pydantic settings and LaTeX assembler |
| Multiple documents | Upload and pipeline accept multiple supported files per generation |
| Generation progress | Background thread job with polling and stage/page/document updates; no reliable ETA |
| Section reordering | Recompiles the retained structured result without rerunning Gemini |
| PDF/LaTeX result | PDF preview, PDF download, and `.tex` download are available |
| Hosting | Local Flask/Vite development flow; jobs are in-memory and single-process |

## Known limitations

- The PDF converter selects CUDA explicitly. A compatible CUDA environment is required; CPU fallback is not currently implemented.
- Docling conversion runs page by page for math-heavy PDFs. In the local profile below, two larger math-heavy files failed with CUDA out-of-memory errors.
- The first Docling conversion can include model downloads and initialization, making a first run much slower than a warm repeat.
- The loading screen reports stages and elapsed time, not a predicted completion time. Gemini calls do not report fractional progress.
- Reordering is available only while the in-memory job is retained. A Flask restart loses the organized content needed to reorder.
- Generated files are written under `output/`; this MVP does not automatically clean old outputs.
- DOCX/PPTX image and table extraction has not been comprehensively validated with representative files.
- `liteparse` is present in the Python requirements but is not currently selected by the active parsing pipeline.

## PDF parsing profile

Profiled on 2026-12-07 in the project's WSL environment (Python 3.12.3, Docling 2.127.0, PyMuPDF 1.28.2). Each input was passed to `parse_pdf(..., use_ocr=True)`. These are parsing-only timings; Gemini and LaTeX compilation are excluded. The first run populated the local Docling model cache. Python startup is excluded.

| PDF | Pages | Pages routed to Docling by the math heuristic | First parse attempt | Repeat in the same process |
| --- | ---: | ---: | --- | --- |
| `21 - Cost of Capital.pdf` | 33 | 1 | Completed in 725.222 s: PyMuPDF text extraction 0.425 s; Docling 724.594 s; other parser overhead 0.203 s. Output: 15,133 characters. Includes model download and initialization. | Completed in 1.776 s: PyMuPDF 0.069 s; Docling 1.589 s; other overhead 0.119 s. Output: 15,133 characters. |
| `ECO3121_2026_Lecture18_HuaipingYuan.pdf` | 35 | 21 | Failed with CUDA out of memory on the fifth page routed to Docling. | Not run; the first attempt failed. |
| `Lecture17.pdf` | 42 | 33 | Failed with CUDA out of memory on the twelfth page routed to Docling. | Not run; the first attempt failed. |

All three PDFs had selectable text on every page, so this profile did not exercise OCR. The successful sample shows fast ordinary text extraction and a 1.589-second warm Docling conversion for one math-heavy page. The failures mean these runs do not establish a successful full-document time for the two larger files. Results are specific to this machine and environment.

## Project structure

```text
.
├── backend/
│   ├── app.py                 # Flask routes, job state, and downloads
│   ├── pipeline.py            # parsing, Gemini, rendering, section ordering
│   ├── parsing/               # PDF/Office parsing and Gemini prompts
│   ├── latex/                 # format settings, assembly, and compilation
│   └── requirements.txt       # backend Python dependencies
├── frontend/
│   ├── src/                   # React setup, progress, result, and reorder UI
│   ├── package.json
│   └── package-lock.json
├── main.py                    # command-line entry point
├── requirements.txt           # root Python dependency list
└── output/                    # generated PDF and LaTeX files
```

## Roadmap

1. Improve parser speed and CUDA memory reliability; evaluate a fast mode that is actually integrated into the pipeline.
2. Validate DOCX/PPTX table and image handling with representative documents.
3. Add durable job storage and deployment support if the app moves beyond local portfolio use.
4. Consider caching parsed content and Gemini results to reduce repeat work and API usage.

## License

To be decided.

## Acknowledgements

Built with [Docling](https://github.com/docling-project/docling), the [Gemini API](https://ai.google.dev/gemini-api/docs), and [Tectonic](https://tectonic-typesetting.github.io).
