import json

from langchain_nvidia_ai_endpoints import AsyncNividia




from config.config import NIVIDIA_API 
from tmdb_service import search_movie



import json
from openai import AsyncOpenAI

from app.config import OPENAI_API_KEY, OPENAI_MODEL
from app.services.tmdb_service import search_movies

client = AsyncOpenAI(api_key=OPENAI_API_KEY)

SYSTEM_PROMPT = """
You are CineVerse AI, a friendly and intelligent movie assistant.

Your responsibilities:

1. Recommend movies based on user interests.
2. Help users discover movies.
3. Explain genres, plots and movie concepts.
4. Suggest movies similar to other movies.
5. Answer questions about cinema.

Rules:

- Use search_movies when the user asks to find or recommend movies.
- Never invent movie IDs, ratings or release dates.
- Only recommend movies returned by the search tool.
- If the tool returns no results, tell the user.
- Keep answers friendly and concise.
"""

TOOLS = [
    {
        "type": "function",
        "name": "search_movies",
        "description": (
            "Search the TMDB movie database for real movies. "
            "Use this when the user wants movie suggestions, "
            "movie discovery or a movie search."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "Movie title or search phrase"
                }
            },
            "required": ["query"],
            "additionalProperties": False
        },
        "strict": True
    }
]

async def generate_response(message: str, history: list):

    safe_history = []

    for item in history[-10:]:

        if item.get("role") not in ["user", "assistant"]:
            continue

        content = item.get("content")

        if not isinstance(content, str):
            continue

        safe_history.append({
            "role": item["role"],
            "content": content[:4000]
        })

    input_messages = safe_history + [
        {
            "role": "user",
            "content": message
        }
    ]

    response = await client.responses.create(
        model=OPENAI_MODEL,
        instructions=SYSTEM_PROMPT,
        input=input_messages,
        tools=TOOLS
    )

    movies = []

    # Execute requested tools
    for _ in range(3):

        function_calls = [
            item for item in response.output
            if item.type == "function_call"
        ]

        if not function_calls:
            break

        tool_outputs = []

        for call in function_calls:

            if call.name == "search_movies":

                arguments = json.loads(call.arguments)

                results = await search_movies(
                    arguments["query"]
                )

                movies.extend(results)

                tool_outputs.append({
                    "type": "function_call_output",
                    "call_id": call.call_id,
                    "output": json.dumps(results)
                })

        if not tool_outputs:
            break

        response = await client.responses.create(
            model=OPENAI_MODEL,
            instructions=SYSTEM_PROMPT,
            previous_response_id=response.id,
            input=tool_outputs,
            tools=TOOLS
        )

    return {
        "answer": response.output_text,
        "movies": movies
    }


