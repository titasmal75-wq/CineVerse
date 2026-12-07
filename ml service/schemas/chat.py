from pydantic import BaseModel , Field

class  ChatRequest(BaseModel):
    message : str = Field(min_length= 1 , max_length=2000)
    history : list[dict] = Field(default_factory=list)

class ChatResponse(BaseModel):
    sucess : bool
    answer : str
    movies : list[dict] = []