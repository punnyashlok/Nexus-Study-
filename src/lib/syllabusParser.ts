import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ParsedTopicItem {
  id: string;
  title: string;
  estimatedMinutes: number;
}

export interface ParsedChapterItem {
  id: string;
  name: string;
  topics: ParsedTopicItem[];
}

export interface ParsedUnitItem {
  id: string;
  name: string;
  chapters: ParsedChapterItem[];
}

export interface ParsedSubjectDraft {
  subjectName: string;
  subjectCode: string;
  units: ParsedUnitItem[];
  rawLinesCount: number;
}

function makeTempId(prefix: string, idx: number): string {
  return `${prefix}_${Date.now().toString(36)}_${idx}`;
}

export async function extractRawTextFromFile(file: File): Promise<string> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.txt') || lower.endsWith('.md') || file.type.startsWith('text/')) {
    return await file.text();
  }

  if (lower.endsWith('.docx')) {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    return result.value || '';
  }

  if (lower.endsWith('.pdf')) {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter(Boolean);
      pages.push(strings.join(' '));
    }
    return pages.join('\n');
  }

  throw new Error('Unsupported file format. Please upload a PDF, DOCX, or TXT file.');
}

/**
 * Deterministic structural parser that extracts Subject, Unit headings,
 * Chapter headings, and Topic items purely from explicit document lines.
 * Never fabricates missing topics.
 */
export function parseSyllabusText(
  rawText: string,
  fallbackSubjectName = '',
): ParsedSubjectDraft {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 1);

  let subjectName = fallbackSubjectName.trim();
  let subjectCode = '';

  const unitRegex = /^(unit|module|section|part)\s+([ivx0-9]+)[\s:.\-]*(.*)$/i;
  const chapterRegex = /^(chapter|ch\.?|week|lecture|topic\s+group)\s+([0-9]+|[ivx]+)[\s:.\-]*(.*)$/i;
  const subjectHeaderRegex = /^(course|subject|module\s+title)\s*:\s*(.+)$/i;
  const codePrefixRegex = /^([A-Z]{2,5}\s*-?\s*\d{2,4}[A-Z]?)\s*[:\-–]\s*(.+)$/;
  const bulletRegex = /^([•\-*◦‣]|\d+[.)]|[a-z][.)])\s+(.+)$/i;

  const units: ParsedUnitItem[] = [];
  let currentUnit: ParsedUnitItem | null = null;
  let currentChapter: ParsedChapterItem | null = null;
  let counter = 0;

  const ensureUnit = (name: string) => {
    currentUnit = {
      id: makeTempId('pu', ++counter),
      name: name.trim(),
      chapters: [],
    };
    units.push(currentUnit);
    currentChapter = null;
  };

  const ensureChapter = (name: string) => {
    if (!currentUnit) {
      ensureUnit('Unit 1');
    }
    currentChapter = {
      id: makeTempId('pc', ++counter),
      name: name.trim(),
      topics: [],
    };
    currentUnit!.chapters.push(currentChapter);
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check explicit Subject / Course declaration
    const subMatch = line.match(subjectHeaderRegex);
    if (subMatch && !subjectName) {
      const val = subMatch[2].trim();
      const codeMatch = val.match(codePrefixRegex);
      if (codeMatch) {
        subjectCode = codeMatch[1].replace(/\s+/g, '');
        subjectName = codeMatch[2].trim();
      } else {
        subjectName = val;
      }
      continue;
    }

    // Check first line course code pattern like "CS301: Algorithms"
    if (i <= 3 && !subjectName) {
      const codeMatch = line.match(codePrefixRegex);
      if (codeMatch) {
        subjectCode = codeMatch[1].replace(/\s+/g, '');
        subjectName = codeMatch[2].trim();
        continue;
      }
    }

    const uMatch = line.match(unitRegex);
    if (uMatch) {
      const label = uMatch[3] ? `${uMatch[1]} ${uMatch[2]} · ${uMatch[3]}` : `${uMatch[1]} ${uMatch[2]}`;
      ensureUnit(label);
      continue;
    }

    const cMatch = line.match(chapterRegex);
    if (cMatch) {
      const label = cMatch[3] ? `${cMatch[1]} ${cMatch[2]} · ${cMatch[3]}` : `${cMatch[1]} ${cMatch[2]}`;
      ensureChapter(label);
      continue;
    }

    // Detect clean title line at start if still no subjectName
    if (i === 0 && !subjectName && line.length < 80 && !bulletRegex.test(line)) {
      subjectName = line;
      continue;
    }

    // Bullet or comma/semicolon-separated topics
    const bMatch = line.match(bulletRegex);
    const cleanedLine = bMatch ? bMatch[2].trim() : line;

    // Skip obvious boilerplate headers/footers
    if (/^(page \d+|syllabus|objectives|prerequisites|textbooks|references)$/i.test(cleanedLine)) {
      continue;
    }

    if (!currentUnit) {
      ensureUnit('Unit 1 · Core Syllabus');
    }
    if (!currentChapter) {
      ensureChapter('Chapter 1 · Topics');
    }

    // Split semicolon or comma-heavy inline topic lists if line is clearly a list (e.g. "Arrays; Linked Lists; Stacks")
    if (cleanedLine.includes(';') && cleanedLine.length > 25) {
      const parts = cleanedLine
        .split(';')
        .map((p) => p.trim())
        .filter((p) => p.length > 1);
      for (const part of parts) {
        currentChapter!.topics.push({
          id: makeTempId('pt', ++counter),
          title: part,
          estimatedMinutes: 45,
        });
      }
    } else if (cleanedLine.length <= 120) {
      currentChapter!.topics.push({
        id: makeTempId('pt', ++counter),
        title: cleanedLine,
        estimatedMinutes: 45,
      });
    }
  }

  return {
    subjectName: subjectName || 'Imported Subject',
    subjectCode: subjectCode || 'SUB101',
    units,
    rawLinesCount: lines.length,
  };
}
