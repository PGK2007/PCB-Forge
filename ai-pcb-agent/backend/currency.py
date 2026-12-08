USD_TO_INR = 94.5


def usd_to_inr(amount: float) -> float:
    return round(float(amount) * USD_TO_INR, 2)
