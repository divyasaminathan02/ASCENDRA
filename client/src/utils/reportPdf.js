import { jsPDF } from 'jspdf';

export function downloadLiveReportPdf(session) {
  if (!session) return;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 42;
  const maxWidth = 510;
  let y = 46;

  const ensureSpace = (needed = 40) => {
    if (y + needed > 785) {
      doc.addPage();
      y = 46;
    }
  };

  const addLine = (text, { size = 10, bold = false, color = [30, 41, 59], gap = 6 } = {}) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(String(text || ''), maxWidth);
    ensureSpace(lines.length * (size + 3) + gap);
    doc.text(lines, marginX, y);
    y += lines.length * (size + 3) + gap;
  };

  addLine('ASCENDRA — Rise ready.', { size: 16, bold: true, color: [79, 70, 229], gap: 4 });
  addLine('Live Interview Practice Performance Report', { size: 13, bold: true, gap: 10 });

  addLine(
    `Company: ${session.companyName || 'General Placement Prep'}  |  Role: ${session.targetRole}  |  Type: ${String(
      session.interviewType || 'general'
    ).toUpperCase()}  |  Difficulty: ${session.difficulty}`,
    { size: 10, gap: 4 }
  );
  addLine(
    `Date: ${new Date(session.createdAt || Date.now()).toLocaleString()}  |  Status: ${session.status}${
      session.isSample ? '  |  [SAMPLE DATA]' : ''
    }`,
    { size: 9, color: [100, 116, 139], gap: 14 }
  );

  const report = session.reportSummary || {};
  addLine('1. Answer Quality & Rubric Evaluation (Separate from Speech & Vision)', {
    size: 12,
    bold: true,
    color: [79, 70, 229],
    gap: 6,
  });
  addLine(
    `Overall Answer Rubric Score: ${report.overallAnswerScore ?? 0}%   |   Technical: ${
      report.technicalScore ?? 0
    }%   |   HR/Structure: ${report.hrBehavioralScore ?? 0}%   |   Project Architecture: ${
      report.projectExplanationScore ?? 0
    }%`,
    { size: 10, bold: true, gap: 6 }
  );
  if (report.aiSummary) addLine(report.aiSummary, { size: 10, gap: 10 });

  const comm = session.communicationMetrics || {};
  addLine('2. Communication Practice Metrics (No Accent Bias)', {
    size: 12,
    bold: true,
    color: [79, 70, 229],
    gap: 6,
  });
  addLine(
    `Pace: ${comm.wordsPerMinute ?? 0} WPM  |  Total Words: ${comm.totalWords ?? 0}  |  Filler Words: ${
      comm.fillerWordCount ?? 0
    } (${comm.fillerWordPercent ?? 0}%)  |  Lexical Variety: ${comm.vocabularyVariety ?? 0}%`,
    { size: 10, gap: 4 }
  );
  addLine(
    `Speaking Duration: ${comm.speakingDurationSeconds ?? 0}s  |  Measurable Pause Total: ${
      comm.measurablePauseDurationSeconds ?? 0
    }s  |  Avg Answer Length: ${comm.avgAnswerLengthWords ?? 0} words`,
    { size: 10, gap: 4 }
  );
  if (comm.methodologyNote) addLine(comm.methodologyNote, { size: 8.5, color: [100, 116, 139], gap: 12 });

  const vis = session.visualPresentationMetrics || {};
  addLine('3. Visual Presentation Observations (Optional Practice Indicators)', {
    size: 12,
    bold: true,
    color: [79, 70, 229],
    gap: 6,
  });
  if (vis.enabled) {
    addLine(
      `Face Visibility: ${vis.faceVisibilityPercent ?? 0}%  |  In-Frame: ${
        vis.inFramePercent ?? 0
      }%  |  Facing Camera: ${vis.facingCameraPercent ?? 0}%  |  Head Stability: ${
        vis.headStabilityScore ?? 0
      }%  |  Lighting: ${vis.lightingStatus || 'not_measured'}`,
      { size: 10, gap: 4 }
    );
    (vis.observations || []).forEach((obs) => addLine(`• ${obs}`, { size: 9.5, gap: 3 }));
  } else {
    addLine('Visual analysis was disabled or not consented to for this session.', { size: 9.5, gap: 4 });
  }
  if (vis.limitationsNote) addLine(vis.limitationsNote, { size: 8.5, color: [100, 116, 139], gap: 12 });

  addLine('4. Question-by-Question Breakdown', {
    size: 12,
    bold: true,
    color: [79, 70, 229],
    gap: 8,
  });

  (session.questions || []).forEach((q, idx) => {
    const ev = (session.answerEvaluations || []).find((e) => e.questionIndex === q.index);
    const tr = (session.transcripts || []).find((t) => t.questionIndex === q.index);
    addLine(`Q${idx + 1}. ${q.question}`, { size: 10, bold: true, gap: 3 });
    addLine(`Source: ${q.sourceLabel}  |  Rubric Score: ${ev?.score ?? 0}%`, {
      size: 8.5,
      color: [100, 116, 139],
      gap: 3,
    });
    if (tr?.finalAnswer) addLine(`Your Answer: ${tr.finalAnswer}`, { size: 9.5, gap: 3 });
    if (ev?.explanation) addLine(`Feedback: ${ev.explanation}`, { size: 9.5, gap: 3 });
    if (ev?.strongerExample) addLine(`Stronger Example: ${ev.strongerExample}`, { size: 9, color: [71, 85, 105], gap: 8 });
  });

  if (report.recommendedNextSteps?.length) {
    addLine('5. Recommended Next Steps', { size: 12, bold: true, color: [79, 70, 229], gap: 6 });
    report.recommendedNextSteps.forEach((step) => addLine(`• ${step}`, { size: 9.5, gap: 3 }));
  }

  const slug = String(session.companyName || session.targetRole || 'session')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  doc.save(`ascendra-live-interview-${slug}.pdf`);
}
