import { jsPDF } from 'jspdf';
import type { ProjectAnalysis, UserProfile } from '../types';

export function exportProjectBriefPdf(analysis: ProjectAnalysis, profile?: UserProfile): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 56) {
      doc.addPage();
      y = 52;
    }
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(28, 27, 26);
  doc.text(`BriefReady — ${analysis.title}`, margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 90, 86);
  const metaParts = [
    analysis.isDemo ? 'Demo Example Dataset' : 'AI-Analyzed Brief (Human Review Required)',
    `Generated: ${new Date().toLocaleDateString()}`,
    profile?.fullName ? `Reviewer: ${profile.fullName}${profile.studioName ? ` (${profile.studioName})` : ''}` : '',
  ].filter(Boolean);
  doc.text(metaParts.join('  |  '), margin, y);
  y += 16;

  doc.setDrawColor(210, 195, 188);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  // Original Request
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(120, 31, 0);
  doc.text('ORIGINAL CLIENT REQUEST', margin, y);
  y += 14;

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(10);
  doc.setTextColor(40, 38, 36);
  const reqLines = doc.splitTextToSize(`"${analysis.text}"`, maxWidth);
  ensureSpace(reqLines.length * 14 + 14);
  doc.text(reqLines, margin, y);
  y += reqLines.length * 14 + 14;

  // Summary Counts
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(28, 27, 26);
  doc.text(
    `Scope Summary:  ${analysis.confirmed.length} Confirmed   ·   ${analysis.unclear.length} Unclear   ·   ${analysis.missing.length} Missing Decisions   ·   Risk Score: ${analysis.riskReport.overallScore}/100 (${analysis.riskReport.overallLevel})`,
    margin,
    y
  );
  y += 20;

  // Structured Project Brief Sections
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(120, 31, 0);
  doc.text('STRUCTURED PROJECT BRIEF', margin, y);
  y += 16;

  for (const field of analysis.brief) {
    const valLines = doc.splitTextToSize(field.value, maxWidth);
    const quoteText = field.quote ? `Source quote: "${field.quote}"` : '';
    const neededHeight = 16 + valLines.length * 13 + (quoteText ? 14 : 0) + 12;
    ensureSpace(neededHeight);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(28, 27, 26);
    doc.text(`${field.label}  [${field.status.toUpperCase()}]`, margin, y);
    y += 13;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(55, 50, 48);
    doc.text(valLines, margin, y);
    y += valLines.length * 13;

    if (quoteText) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(110, 95, 88);
      doc.text(quoteText, margin, y + 2);
      y += 13;
    }
    y += 8;
  }

  // Open Client Questions
  if (analysis.questions.length > 0) {
    ensureSpace(40);
    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(120, 31, 0);
    doc.text('PRIORITISED CLIENT CLARIFICATION QUESTIONS', margin, y);
    y += 16;

    analysis.questions.forEach((q, idx) => {
      const qLines = doc.splitTextToSize(
        `${idx + 1}. [${q.priority}] ${q.question}`,
        maxWidth
      );
      ensureSpace(qLines.length * 13 + 8);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(28, 27, 26);
      doc.text(qLines, margin, y);
      y += qLines.length * 13 + 6;
    });
  }

  // Responsible Oversight Footer Notice
  ensureSpace(36);
  y += 10;
  doc.setDrawColor(210, 195, 188);
  doc.line(margin, y, pageWidth - margin, y);
  y += 14;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(110, 95, 88);
  const disclaimer = doc.splitTextToSize(
    'Human-in-the-loop notice: BriefReady is a decision-support tool. Items marked "To be confirmed" require explicit client clarification and sign-off before serving as a delivery baseline.',
    maxWidth
  );
  doc.text(disclaimer, margin, y);

  const safeSlug = analysis.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  doc.save(`briefready-${safeSlug || 'project-brief'}.pdf`);
}
