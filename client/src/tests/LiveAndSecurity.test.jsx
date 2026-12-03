import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PreInterviewSetup } from '@/pages/live-interview/PreInterviewSetup';
import { LiveReportView } from '@/pages/live-interview/LiveReportView';
import { PrivacyMethodologyContent } from '@/pages/live-interview/PrivacyMethodologyModal';

describe('ASCENDRA Live Interview UI & Consent Controls', () => {
  it('enforces explicit vision dependency on camera consent and dispatches interview launch', () => {
    const onStartInterview = vi.fn();

    function Wrapper() {
      const [config, setConfig] = useState({
        companyId: '',
        companyName: 'General Placement Prep',
        targetRole: 'Software Engineer',
        interviewType: 'technical',
        difficulty: 'medium',
        durationMinutes: 20,
        questionCount: 4,
        preferredVoice: '',
        speechRate: 1,
        volume: 1,
        mode: 'hybrid',
      });
      const [consent, setConsent] = useState({
        cameraConsent: true,
        micConsent: true,
        visionConsent: true,
        recordingConsent: false,
        transcriptStorageConsent: true,
      });

      return (
        <PreInterviewSetup
          companies={[{ _id: 'c1', name: 'Nimbus Cloud Labs' }]}
          voices={[]}
          capabilities={{
            isSecureContext: true,
            hasGetUserMedia: true,
            hasGetDisplayMedia: true,
            hasSpeechRecognition: true,
            hasSpeechSynthesis: true,
            hasMediaRecorder: true,
          }}
          apiConnected={true}
          isOnline={true}
          config={config}
          setConfig={setConfig}
          consent={consent}
          setConsent={setConsent}
          onStartInterview={onStartInterview}
          isStarting={false}
          onOpenPrivacy={vi.fn()}
          onViewHistory={vi.fn()}
          historyCount={2}
        />
      );
    }

    render(<Wrapper />);

    const visionCheckbox = screen.getByLabelText(/Enable Optional Visual Framing Feedback/i);
    const cameraCheckbox = screen.getByLabelText(/Enable Webcam Video Preview/i);
    expect(visionCheckbox).not.toBeDisabled();

    fireEvent.click(cameraCheckbox);
    expect(visionCheckbox).toBeDisabled();
    expect(visionCheckbox).not.toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: /Project Explanation/i }));
    fireEvent.click(screen.getByRole('button', { name: /Enter Live Interview Room/i }));
    expect(onStartInterview).toHaveBeenCalledTimes(1);
  });

  it('renders separated report sections and guards session deletion with confirmation', () => {
    const onDeleteSession = vi.fn();
    const session = {
      _id: 's1',
      companyName: 'SAMPLE Nimbus Cloud Labs',
      targetRole: 'Full-Stack Developer',
      interviewType: 'technical',
      difficulty: 'medium',
      status: 'completed',
      isSample: true,
      createdAt: new Date().toISOString(),
      questions: [
        {
          index: 0,
          question: 'Explain database indexing trade-offs.',
          skill: 'Databases',
          sourceLabel: 'SAMPLE Previously Reported Question',
          isAiGenerated: false,
        },
      ],
      transcripts: [
        {
          questionIndex: 0,
          inputMode: 'hybrid',
          durationSeconds: 35,
          finalAnswer: 'Indexes speed up reads using B-trees while slowing down writes.',
        },
      ],
      answerEvaluations: [
        {
          questionIndex: 0,
          score: 82,
          explanation: 'Clear read vs write trade-off.',
          turnSpeechMetrics: { wordsPerMinute: 120, wordCount: 10 },
        },
      ],
      communicationMetrics: {
        wordsPerMinute: 120,
        totalWords: 10,
        fillerWordCount: 0,
        fillerWordPercent: 0,
        avgAnswerLengthWords: 10,
        speakingDurationSeconds: 35,
        measurablePauseDurationSeconds: 1.2,
        vocabularyVariety: 80,
        clarityIndicator: 85,
        methodologyNote: 'Never penalizes accents.',
      },
      visualPresentationMetrics: {
        enabled: true,
        faceVisibilityPercent: 95,
        inFramePercent: 92,
        facingCameraPercent: 86,
        headStabilityScore: 90,
        lightingStatus: 'good',
        smileFrequencyPercent: 20,
        observations: ['Balanced lighting observed.'],
        limitationsNote: 'Never predicts emotion or honesty.',
      },
      reportSummary: {
        overallAnswerScore: 82,
        technicalScore: 82,
        hrBehavioralScore: 80,
        projectExplanationScore: 80,
        strongestAreas: ['Indexing trade-offs'],
        weakestAreas: ['Latency metrics'],
        priorityImprovements: ['Quantify p95 numbers'],
        recommendedNextSteps: ['Practice query plans'],
      },
    };

    render(
      <LiveReportView
        session={session}
        history={[session]}
        compareIds={{ a: '', b: '' }}
        setCompareIds={vi.fn()}
        onSelectSession={vi.fn()}
        onCompareSessions={vi.fn()}
        onSyncTasks={vi.fn()}
        onDeleteSession={onDeleteSession}
        onStartNew={vi.fn()}
        onOpenPrivacy={vi.fn()}
      />
    );

    expect(screen.getByText(/1\. Answer Quality & Rubric Evaluation/i)).toBeInTheDocument();
    expect(screen.getByText(/2\. Communication Practice Metrics/i)).toBeInTheDocument();
    expect(screen.getByText(/3\. Visual Presentation Observations/i)).toBeInTheDocument();
    expect(screen.getByText(/Sample data/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Delete Session/i }));
    expect(onDeleteSession).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Confirm Delete/i }));
    expect(onDeleteSession).toHaveBeenCalledWith('s1');
  });

  it('discloses computer vision limitations clearly in Privacy & Methodology view', () => {
    render(<PrivacyMethodologyContent />);
    expect(screen.getByText(/What Computer Vision NEVER Measures/i)).toBeInTheDocument();
    expect(screen.getByText(/Emotion, stress, nervousness, or hidden feelings/i)).toBeInTheDocument();
    expect(screen.getByText(/Score Separation Guarantee/i)).toBeInTheDocument();
  });
});
