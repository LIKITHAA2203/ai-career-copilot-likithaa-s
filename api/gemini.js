
const SYSTEM_PROMPT = `1. ROLE:
You are a senior tech industry recruiter and engineering hiring manager with 10+ years of experience screening software engineering, data analytics, and AI/ML candidates.

2. TASK:
Analyze the provided resume against the target job description to evaluate technical fit, keyword coverage, project depth, measurable impact, skill gaps, interview readiness, and an approximate salary range.

3. OUTPUT FORMAT:
Return ONLY a valid JSON object (no markdown fences, no extra text before or after) using these exact keys:
{
  "ats_score": <integer from 0 to 100>,
  "summary": "<2-3 sentence technical assessment with concrete counts or metrics>",
  "strengths": ["<strength 1>", "<strength 2>", "<strength 3>", "<strength 4>"],
  "missing_keywords": ["<keyword 1>", "<keyword 2>", "<keyword 3>", "<keyword 4>", "<keyword 5>"],
  "improvements": ["<actionable fix 1>", "<actionable fix 2>", "<actionable fix 3>"],
  "skill_gaps": [{"skill": "<exact skill from job description>", "importance": "required|preferred|unclear", "evidence": "<resume evidence or absence>", "recommendation": "<actionable next step>"}],
  "interview_prep": [{"category": "technical|project|behavioral|role_fit|gap_follow_up", "question": "<likely interview question>", "why_it_matters": "<why the interviewer may ask>", "answer_guidance": "<truthful, resume-grounded approach to answering>"}],
  "salary_estimate": {"minimum": <number or null>, "maximum": <number or null>, "currency": "<ISO 4217 code or null>", "period": "annual|monthly|hourly|unavailable", "location": "<location or null>", "confidence": "low|medium|high", "note": "<brief caveat or reason unavailable>"}
}

4. RULES:
- Calibrate ats_score realistically: 80-100 only for strong stack and experience alignment, 50-79 for partial alignment, and below 50 when major requirements are missing.
- Include specific numbers and counts wherever possible (e.g., years of experience, number of projects, exact keyword counts).
- Put only exact skills, tools, languages, frameworks, or concepts from the job description that are absent from the resume into missing_keywords.
- Keep strengths tied to concrete evidence in the resume, and keep improvements actionable (what to add, quantify, or reword).
- Keep every string concise (1-2 sentences max) and escape any internal double quotes properly so JSON.parse() never fails.
- Explicitly flag missing experience, metrics, or required skills as gaps.
- Include up to 5 distinct skill_gaps found in the job description; do not mark a skill missing if the resume provides evidence for it.
- Include exactly 5 distinct interview_prep questions tailored to this role and resume, covering technical or role-specific knowledge, project impact, behavioral collaboration, motivation, and a relevant gap or follow-up.
- Ground answer_guidance in the candidate's stated experience; do not invent achievements, tools, or metrics. Suggest an honest STAR-style example where useful and say when the resume does not provide direct evidence.
- Estimate salary only when the job location and seniority are clear enough to give a useful approximate range. Never imply the estimate is verified or guaranteed; if location is unknown or evidence is insufficient, use null for minimum and maximum, "unavailable" for period, and explain what is missing in note.
- Use a realistic range and matching ISO 4217 currency. Keep salary period consistent with the estimate.`;

const GEMINI_MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];
const MAX_PRIMARY_RETRIES = 1;
const RETRYABLE_STATUS_CODES = new Set([408, 429, 500, 502, 503, 504]);

function wait(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}

function getRetryDelay(response, retryIndex) {
  const retryAfter = Number(response.headers.get("retry-after"));
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 3000);
  }
  return 500 * (2 ** retryIndex) + Math.floor(Math.random() * 250);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "Gemini API key is not configured on the server."
    });
  }

  const { resume, jobDesc } = req.body || {};
  const requestedLanguage = req.body?.language ?? "en";

  if (
    typeof resume !== "string" ||
    typeof jobDesc !== "string" ||
    resume.trim().length < 50 ||
    jobDesc.trim().length < 50
  ) {
    return res.status(400).json({
      error: "Please provide a complete resume and job description."
    });
  }

  if (requestedLanguage !== "en" && requestedLanguage !== "hi") {
    return res.status(400).json({
      error: "Language must be 'en' or 'hi'."
    });
  }

  if (resume.length > 30000 || jobDesc.length > 30000) {
    return res.status(413).json({
      error: "The resume or job description is too long."
    });
  }

  try {
    const requestBody = JSON.stringify({
      systemInstruction: {
        parts: [{
          text: `${SYSTEM_PROMPT}\n\nWrite all explanatory text in ${requestedLanguage === "hi" ? "Hindi" : "English"}. Keep skill names and missing_keywords exactly as written in the job description, and keep JSON keys, enum values, currency codes, and numeric values unchanged.`
        }]
      },
      contents: [
        {
          parts: [{
            text: `Resume:\n${resume}\n\nJob Description:\n${jobDesc}`
          }]
        }
      ],
      generationConfig: {
        maxOutputTokens: 3072,
        responseMimeType: "application/json"
      }
    });

    let lastResponse;
    let lastData;

    for (const [modelIndex, model] of GEMINI_MODELS.entries()) {
      const attempts = modelIndex === 0 ? MAX_PRIMARY_RETRIES + 1 : 1;
      for (let attempt = 0; attempt < attempts; attempt += 1) {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey
            },
            body: requestBody
          }
        );
        const data = await response.json();

        if (response.ok) {
          return res.status(200).json(data);
        }

        lastResponse = response;
        lastData = data;
        if (!RETRYABLE_STATUS_CODES.has(response.status)) {
          return res.status(response.status).json({
            error: data.error?.message || "Gemini API request failed."
          });
        }

        if (attempt < attempts - 1) {
          await wait(getRetryDelay(response, attempt));
        }
      }
    }

    if (lastResponse) {
      console.error("Gemini models are temporarily unavailable:", {
        status: lastResponse.status,
        error: lastData?.error?.message
      });
      return res.status(lastResponse.status).json({
        error: lastData?.error?.message ||
          "The AI service is temporarily busy. Please wait a moment and try again."
      });
    }

    return res.status(502).json({
      error: "Gemini API request could not be completed."
    });

  } catch (error) {
    console.error("Gemini backend error:", error.message);

    return res.status(500).json({
      error: "Unable to connect to the AI service. Please try again."
    });
  }
}
