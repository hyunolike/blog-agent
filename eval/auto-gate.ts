import { readFileSync } from "node:fs";
import { evaluateGate, type Baseline } from "@/lib/rag-gate";
import { gateKind } from "@/lib/release-policy";

const baseline = JSON.parse(readFileSync("eval/manifests/gold-baseline.json", "utf8")) as Baseline;
const kind = gateKind(baseline);
const report = evaluateGate(readFileSync(process.argv[2] ?? "data/index.json", "utf8"), readFileSync("eval/questions.jsonl", "utf8"), baseline, kind);
console.log(JSON.stringify(report));
if (report.status !== "pass") process.exitCode = 1;
