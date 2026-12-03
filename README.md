
# AI Career Copilot — Resume Analyzer

An AI-powered resume analyzer that evaluates resumes against job descriptions using Google's Gemini API.

## Features
- Resume analysis against job descriptions
- ATS compatibility score
- Resume strengths identification
- Missing keyword detection
- Actionable improvement suggestions
- Five tailored interview questions with answer guidance
- PDF resume text extraction in the browser
- English or Hindi analysis output
- Skill-gap analysis and an approximate salary range
- Up to 10 saved analysis results in browser localStorage
- Optional labels for identifying analyses in history; PDF filenames are used when no label is entered
- Print-ready results that can be saved as a PDF
- An interactive word-scramble game while analysis is processing
- Live analysis elapsed time and request cancellation

## Technologies Used
- HTML
- CSS
- JavaScript
- PDF.js (loaded from cdnjs)
- Google Gemini API
- Node.js
- Vercel Serverless Functions

## Project Structure
- index.html — Frontend interface
- api/gemini.js — Secure backend API
- .gitignore — Excludes sensitive files

## Security
The Gemini API key is stored as a server-side environment variable named GEMINI_API_KEY. It is not included in the frontend source code.
Resume and job-description text are sent to the server-side Gemini endpoint only when the user runs an analysis. Browser history stores analysis results and optional analysis labels, not the source resume or job description. Salary ranges are AI-generated estimates and should be independently verified.

## Feature notes
- PDF uploads are text-extracted locally in the browser. Scanned/image-only PDFs need OCR or pasted text instead. PDF.js is loaded from cdnjs.
- The Hindi/English selector controls the language of Gemini's explanatory text; job-description skill names remain in their original wording.
- Interview prep includes five role-specific questions, why they may be asked, and truthful answer guidance based on the resume.
- “Download as PDF” opens the browser print dialog. Select “Save as PDF” there.
- History is limited to the 10 latest complete analyses and remains in the current browser's localStorage. Add an optional name before analysis to distinguish multiple resumes; uploaded PDF filenames are used as labels by default. Clicking a history entry reopens its full analysis.
- The word-scramble game is available only while an analysis request is in progress.
- The elapsed timer measures the active analysis request; cancelling aborts that request and keeps the entered text available for retry.
- The Gemini backend retries transient service errors and falls back to Gemini Flash-Lite when the primary model is unavailable.

## Setup
1. Clone this repository.
2. Configure GEMINI_API_KEY in your deployment environment.
3. Deploy using Vercel.
4. Open the deployed website and analyze a resume.

## Author
AI Career Copilot Project
