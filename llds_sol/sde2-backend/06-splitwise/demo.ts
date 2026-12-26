import { check, checkThrows } from "../../shared/check.ts";
import { Group } from "./src/services/group.ts";
import { EqualSplit } from "./src/strategies/equal-split.ts";
import { ExactSplit } from "./src/strategies/exact-split.ts";
import { PercentSplit } from "./src/strategies/percent-split.ts";

const everyone = ["asha", "ravi", "meera"];
const trip = new Group(everyone);
const balances = () => everyone.map((id) => trip.balanceOf(id));

const dinner = trip.addExpense("Dinner", "asha", 10000, new EqualSplit(everyone));
check("₹100 split 3 ways loses no paise", dinner.shares.map((s) => s.amountPaise), [3334, 3333, 3333]);
check("the payer is owed the rest", balances(), [6666, -3333, -3333]);

trip.addExpense("Cab", "ravi", 3333, new ExactSplit([{ userId: "meera", amountPaise: 3333 }]));
check("ravi's debt moves to meera", balances(), [6666, 0, -6666]);
check("two debts become one payment", trip.suggestedPayments(), [{ from: "meera", to: "asha", amountPaise: 6666 }]);

trip.settleUp({ from: "meera", to: "asha", amountPaise: 6666 });
check("settled: nobody owes anything", [balances(), trip.suggestedPayments()], [[0, 0, 0], []]);

const percent = new PercentSplit([{ userId: "asha", percent: 50 }, { userId: "ravi", percent: 50 }]);
check("a percent split also adds up", percent.shares(101).map((s) => s.amountPaise), [51, 50]);

checkThrows("exact shares must match the total", () => trip.addExpense("Bad", "asha", 100, new ExactSplit([{ userId: "ravi", amountPaise: 90 }])), /add up to 90/);
checkThrows("outsiders are rejected", () => trip.addExpense("Bad", "asha", 100, new EqualSplit(["asha", "ghost"])), /ghost/);
check("a rejected expense changes nothing", balances(), [0, 0, 0]);
