from fastapi import FastAPI, HTTPException
from database import supabase
from schemas import ExpenseCreate
import crud

app = FastAPI(
    title="Expense Tracker API",
    description="Personal Expense Management System",
    version="1.0.0"
)

from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def home():
    return {"message": "Welcome to Expense tracker ! "}


@app.get("/test-db")
def test_db():

    response = (
        supabase.table("expenses")
        .select("*")
        .execute()
    )

    return {
        "status": "Connected successfully",
        "data": response.data
    }

@app.get("/expenses")
def get_expenses():
    try:
        response = supabase.table("expenses").select("*").execute()
        return response.data
    except Exception as error:
        print("Fetch failed:", error)
        raise HTTPException(status_code=500, detail="Unable to fetch expenses")

@app.post("/expenses")
def add_expense(expense: ExpenseCreate):
    try:
        result=crud.create_expense(expense)
        return{
            "message":"Expense added successfully",
            "data":result
        }
    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Unable to add expense"
        )

print("succes")