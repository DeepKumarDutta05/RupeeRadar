from database import supabase


def create_expense(expense):

    response = (
        supabase
        .table("expenses")
        .insert(expense.model_dump(mode="json"))
        .execute()
    )

    return response.data