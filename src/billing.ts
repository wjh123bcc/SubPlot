import type { Plan } from './types'

export function getPlanCostAtMonth(plan: Plan, month: number): number {
  let total = month >= 1 ? -plan.deduction : 0

  for (let currentMonth = 1; currentMonth <= month; currentMonth += 1) {
    const subscriptionMonth = currentMonth - plan.giftMonths
    if (subscriptionMonth < 1) continue

    const activeRule = plan.rules
      .filter((rule) => {
      const inRange = subscriptionMonth >= rule.startMonth &&
        (rule.endMonth === -1 || subscriptionMonth <= rule.endMonth)
      return inRange
      })
      .sort((left, right) => right.startMonth - left.startMonth)[0]

    if (activeRule) {
      const isChargeMonth = (subscriptionMonth - activeRule.startMonth) % activeRule.periodMonths === 0
      if (isChargeMonth) total += activeRule.pricePerPeriod
    }
  }

  return total
}

export function getPlanTimeline(plan: Plan, months: number): Array<{ month: number; cost: number }> {
  return Array.from({ length: months + 1 }, (_, month) => ({
    month,
    cost: getPlanCostAtMonth(plan, month),
  }))
}