import re
from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field, field_validator

# Enums
class Orientation(str, Enum):
    portrait = "portrait"
    landscape = "landscape"

# Settings 
class FormatSettings(BaseModel):
    ContentType = Literal[
        "definition",
        "theorem",
        "example",
        "formula",
        "explanation",
    ]
    font_size: Literal["tiny", "scriptsize", "footnotesize", "small", "normalsize"] = "footnotesize"
    columns: int = Field(default=2, ge=1, le=4)
    orientation: Orientation = Orientation.portrait
    margin: str = "1in"
    detail_level: Literal["compact", "balanced", "detailed"] = "balanced"
    paper_size: Literal["a4", "letter"] = "a4"
    included_content: list[ContentType] = Field(
        default_factory=lambda: [
            "definition",
            "theorem",
            "example",
            "formula",
            "explanation",
        ]
    )


    @field_validator("margin")
    @classmethod
    def validate_margin(cls, value):
        match = re.fullmatch(r"([0-9]+(?:\.[0-9]+)?)(in|cm|mm|pt)", value)
        if match is None or float(match.group(1)) <= 0:
            raise ValueError("Margin must be a positive measurement such as 1in.")
        return value

# Unused rn
class FileSettings(BaseModel):
    file_name: str = "cheatsheet"
