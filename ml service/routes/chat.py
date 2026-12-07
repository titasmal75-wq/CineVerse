from fastapi import APIRouter, HTTPException
from openai import APIError, RateLimitError

from app.schemas.chat import ChatRequest, ChatResponse
from app.services.llm_service import generate_response

router = APIRouter(prefix="/api/ai", tags=["AI Assistant"])

@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):

    try:
        result = await generate_response(
            request.message,
            request.history
        )

        return ChatResponse(
            success=True,
            answer=result["answer"],
            movies=result["movies"]
        )

    except RateLimitError:
        raise HTTPException(
            status_code=429,
            detail="AI service rate limit reached"
        )

    except APIError:
        raise HTTPException(
            status_code=502,
            detail="AI service is temporarily unavailable"
        )

    except Exception as error:
        print("Chat error:", error)

        raise HTTPException(
            status_code=500,
            detail="Something went wrong"
        )