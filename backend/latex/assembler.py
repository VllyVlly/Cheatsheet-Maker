from backend.parsing.jsonformat import ItemType
from backend.latex.settings import Orientation, FormatSettings

import subprocess
import re
from pathlib import Path

def escape_latex(text: str) -> str:
    replacements = {
        "\\": r"\textbackslash{}",
        "&": r"\&",
        "%": r"\%",
        "$": r"\$",
        "#": r"\#",
        "_": r"\_",
        "{": r"\{",
        "}": r"\}",
        "~": r"\textasciitilde{}",
        "^": r"\textasciicircum{}",
    }
    split = re.split(r'(\$[^$]*\$)', text)
    result = []
    for entry in split:
        if entry.startswith("$") and entry.endswith("$"):
            result.append(entry)
        else:
            for char in entry:
                result.append(replacements.get(char, char))
    return "".join(result)

def assemble_latex(org_data, settings: FormatSettings = FormatSettings()):
    lines = [
        r"\documentclass{article}",
        r"\usepackage{amsmath}",
    ]

    paper_option = {
        "a4": "a4paper",
        "letter": "letterpaper",
    }[settings.paper_size]

    geometry_options = [paper_option, f"margin={settings.margin}"]

    if settings.orientation == "landscape":
        geometry_options.append("landscape")

    lines.append(
        f"\\usepackage[{', '.join(geometry_options)}]{{geometry}}"
    )

    if settings.orientation == Orientation.landscape:
        lines.append(r"\usepackage{pdflscape}")
    if settings.columns > 1:
        lines.append(r"\usepackage{multicol}")


    lines.append(r"\begin{document}")
    lines.append(f"\\{settings.font_size}")
    if settings.columns > 1:
        lines.append(r"\raggedcolumns")
        lines.append(f"\\begin{{multicols}}{{{settings.columns}}}")

    for section, contents in org_data.items():
        lines.append(f"\\section{{{section}}}")
        for entry in contents:
            match entry.type:
                case ItemType.definition:
                    lines.append(f"\\textbf{{{escape_latex(entry.content)}}}")
                    lines.append("") 
                case ItemType.example:
                    lines.append(f"\\textit{{{escape_latex(entry.content)}}}")
                    lines.append("") 
                case ItemType.formula:
                    lines.append(f"${entry.content}$")
                    lines.append("") 
                case ItemType.explanation:
                    lines.append(escape_latex(entry.content))
                    lines.append("") 
                case ItemType.theorem:
                    lines.append(f"\\textbf{{{escape_latex(entry.content)}}}")
                    lines.append("") 

    if settings.columns > 1:
        lines.append(r"\end{multicols}")
    lines.append(r"\end{document}")
    return "\n".join(lines)


def compile_latex(tex_content, output_dir="output", filename="cheatsheet"):
    output_directory = Path(output_dir).expanduser().resolve()
    output_directory.mkdir(parents=True, exist_ok=True)
    tex_path = output_directory / f"{filename}.tex"
    with tex_path.open("w", encoding="utf-8") as f:
        f.write(tex_content)

    result = subprocess.run(
        ["tectonic", tex_path.name],
        cwd=output_directory,
        capture_output=True,
        text=True,
    )

    if result.returncode != 0:
        print("Compilation failed:")
        print(result.stderr)
        return None

    return str(output_directory / f"{filename}.pdf")
