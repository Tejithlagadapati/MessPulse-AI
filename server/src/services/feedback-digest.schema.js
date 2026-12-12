const { z } = require("zod");

const evidence = z.object({
    feedbackRef: z.string().regex(/^F\d{1,2}$/),
    quote: z.string().min(1).max(240)
}).strict();
const theme = z.object({
    theme: z.string().trim().min(1).max(100),
    summary: z.string().trim().min(1).max(500),
    evidence: z.array(evidence).min(1).max(4)
}).strict();
const recommendation = z.object({
    action: z.string().trim().min(1).max(300),
    rationale: z.string().trim().min(1).max(500),
    evidence: z.array(evidence).min(1).max(4)
}).strict();

const digestInterpretationSchema = z.object({
    positiveThemes: z.array(theme).max(8),
    negativeThemes: z.array(theme).max(8),
    recurringComplaints: z.array(theme).max(8),
    recommendations: z.array(recommendation).max(8)
}).strict().superRefine((value, context) => {
    value.recurringComplaints.forEach((complaint, index) => {
        if (new Set(complaint.evidence.map((item) => item.feedbackRef)).size < 2) {
            context.addIssue({ code: "custom", path: ["recurringComplaints", index, "evidence"], message: "Recurring complaints require evidence from at least two feedback entries" });
        }
    });
});

module.exports = { digestInterpretationSchema };
