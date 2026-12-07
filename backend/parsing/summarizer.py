from backend.parsing.jsonformat import ExtractedItem
import json
import google
import time

PROMPT = """
You are summarizing lecture notes for an exam cheatsheet.

INPUT FORMAT
The input is a JSON object with one field, "items", containing a list of items
produced by a classifier. Each item has:
- type: one of definition, theorem, example, formula, explanation.
- content: the text of the item. Math is written in LaTeX.
- section: the heading the item belongs to.

TASK
For items of type definition, example, and explanation:
- Rewrite content using the selected detail instructions.
- Remove filler and repetition. Do not add information that is not in the original.

For items of type formula and theorem:
- Return them exactly as given. Do not change them at all.

MATH RULES
- Math wrapped in $...$ inside content must be copied exactly as it is.
- Do not edit, reformat, add, or remove any math or its $ delimiters.
- Only change the words around the math.

OUTPUT FORMAT
- Return a JSON array in exactly the same format as the input.
- Keep the same number of items, in the same order.
- Keep id, type, and section unchanged for every item.
- Only `content` may change, and only for definition, example, and explanation items.
- Do not merge, split, add, or drop items.

Now summarize the following items:
"""

DETAIL_PROMPTS = {
    "compact": """
    COMPACT DETAIL:
    For definition, example, and explanation items, summarize aggressively.
    Keep only the central idea and any condition needed to avoid changing its meaning.
    Prefer one sentence of at most 12 words.
    """,
    "balanced": """
    BALANCED DETAIL:
    For definition, example, and explanation items, preserve the key idea and
    essential context. Prefer one or two concise sentences, with at most 20 words
    per sentence.
    """,
    "detailed": """
    DETAILED DETAIL:
    For definition, example, and explanation items, preserve relevant nuance,
    assumptions, conditions, and reasoning steps from the input. Use up to three
    concise sentences, with at most 30 words per sentence. Do not add information.
    """,
}


def summarizer_gemini(client, items, model="gemini-3.6-flash", max_retries=4, extra_prompt="", detail_level="balanced"):
    text = json.dumps([item.model_dump(mode="json") for item in items], ensure_ascii=False)
    detail_prompt = DETAIL_PROMPTS.get(detail_level)
    if detail_prompt is None:
        raise ValueError(f"Unsupported detail level: {detail_level}")

    prompt = (
        PROMPT
        + "\n\n"
        + detail_prompt
        + "\n\n"
        + extra_prompt
        + "\n\nItems to summarize:\n"
        + text
    )
    for attempt in range(max_retries):
        try:
            response = client.models.generate_content(
                model=model,
                contents=prompt,
                config={
                    "response_mime_type": "application/json",
                    "response_schema": list[ExtractedItem],
                },
            )
            return response.parsed
        except google.genai.errors.ServerError as e:
            wait = 2 ** attempt
            print(f"Gemini overloaded (attempt {attempt+1}/{max_retries}), retrying in {wait}s...")
            time.sleep(wait)

    print(f"classify() failed after {max_retries} attempts, returning None")
    return None
