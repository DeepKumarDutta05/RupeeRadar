from pydantic import BaseModel,Field
from datetime import date
from typing import Optional

class ExpenseCreate(BaseModel):
    title:str=Field(min_length=1)
    amount:float=Field(gt=0)
    category:str=Field(min_length=1)
    expense_date:date
    description:Optional[str]=None
    
