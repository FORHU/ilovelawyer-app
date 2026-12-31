import { versioned } from "@/lib/api-version"

type Plan = {
  code: string
  name: string
  amountMinor: number
}

export async function getUkLawyerPlans(origin: string): Promise<Plan[]> {
  const api = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001").replace(/\/$/, "")
  try {
    const response = await fetch(`${api}${versioned("/api/public/uk-lawyer-plans")}`, {
      headers: { Origin: origin },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(3000),
    })
    if (!response.ok) return []

    const data = await response.json()
    if (!Array.isArray(data?.plans)) return []

    return data.plans.flatMap((plan: unknown) => {
      if (!plan || typeof plan !== "object") return []
      const { code, name, currency, interval, amountMinor } = plan as Record<string, unknown>
      if (
        typeof code !== "string" || !code.trim() ||
        typeof name !== "string" || !name.trim() ||
        currency !== "GBP" || interval !== "month" ||
        typeof amountMinor !== "number" || !Number.isSafeInteger(amountMinor) || amountMinor < 0
      ) return []

      return [{ code, name, amountMinor }]
    })
  } catch {
    return []
  }
}
