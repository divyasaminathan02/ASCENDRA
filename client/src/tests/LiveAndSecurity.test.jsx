import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { api } from '@/api/client';
import { ToastProvider } from '@/components/ui';
import { LiveInterviewPage } from '@/pages/live-interview/LiveInterviewPage';
import { PreInterviewSetup } from '@/pages/live-interview/PreInterviewSetup';
import { LiveReportView } from '@/pages/live-interview/LiveReportView';
import { PrivacyMethodologyContent } from '@/pages/live-interview/PrivacyMethodologyModal';

describe('ASCENDRA Live Interview UI & Consent Controls', () => {
  it('enforces explicit vision dependency on camera consent and dispatches interview launch even with { items } API shape', () => {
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
          companies={{ items: [{ _id: 'c1', name: 'Nimbus Cloud Labs' }] }}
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

  it('completes full LiveInterviewPage start -> answer -> finish -> report flow with real UI providers', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const getSpy = vi.spyOn(api, 'get').mockImplementation(async (url) => {
      if (url === '/health') return { data: { success: true, data: { status: 'ok', database: 'connected' } } };
      if (url.startsWith('/companies')) {
        return {
          data: {
            success: true,
            data: { items: [{ _id: 'comp-1', name: 'SAMPLE Nimbus Cloud Labs' }], pagination: {} },
          },
        };
      }
      if (url.startsWith('/live-interviews?')) return { data: { success: true, data: [] } };
      if (url === '/live-interviews/sess-1') {
        return {
          data: {
            success: true,
            data: {
              _id: 'sess-1',
              companyName: 'SAMPLE Nimbus Cloud Labs',
              targetRole: 'Software Engineer',
              interviewType: 'technical',
              difficulty: 'medium',
              status: 'completed',
              createdAt: new Date().toISOString(),
              questions: [
                {
                  index: 0,
                  question: 'Explain database indexing.',
                  skill: 'Databases',
                  sourceLabel: 'AI-Generated Practice Question',
                  isAiGenerated: true,
                },
              ],
              transcripts: [{ questionIndex: 0, inputMode: 'typed', durationSeconds: 20, finalAnswer: 'B-trees speed up lookups.' }],
              answerEvaluations: [{ questionIndex: 0, score: 85, explanation: 'Good answer.', turnSpeechMetrics: { wordCount: 4 } }],
              communicationMetrics: { wordsPerMinute: 120, totalWords: 4, fillerWordCount: 0, fillerWordPercent: 0, avgAnswerLengthWords: 4, speakingDurationSeconds: 20, measurablePauseDurationSeconds: 0, vocabularyVariety: 90, clarityIndicator: 85 },
              visualPresentationMetrics: { enabled: false },
              reportSummary: { overallAnswerScore: 85, technicalScore: 85, hrBehavioralScore: 80, projectExplanationScore: 80, strongestAreas: ['Indexing'], weakestAreas: ['Metrics'], priorityImprovements: ['Add metrics'], recommendedNextSteps: ['Practice SQL'] },
            },
          },
        };
      }
      return { data: { success: true, data: [] } };
    });

    const postSpy = vi.spyOn(api, 'post').mockImplementation(async (url) => {
      if (url === '/live-interviews/start') {
        return {
          data: {
            success: true,
            data: {
              session: {
                _id: 'sess-1',
                companyName: 'SAMPLE Nimbus Cloud Labs',
                targetRole: 'Software Engineer',
                interviewType: 'technical',
                difficulty: 'medium',
                durationMinutes: 20,
                questionCount: 2,
                status: 'active',
                interviewerGreeting: 'Welcome to ASCENDRA.',
                transcript: [{ speaker: 'ai', text: 'Explain database indexing.' }],
              },
              currentQuestion: {
                index: 0,
                question: 'Explain database indexing.',
                skill: 'Databases',
                sourceLabel: 'AI-Generated Practice Question',
                isAiGenerated: true,
              },
            },
          },
        };
      }
      if (url === '/live-interviews/sess-1/answer') {
        return {
          data: {
            success: true,
            data: {
              session: {
                _id: 'sess-1',
                companyName: 'SAMPLE Nimbus Cloud Labs',
                targetRole: 'Software Engineer',
                interviewType: 'technical',
                durationMinutes: 20,
                questionCount: 2,
                status: 'active',
                transcript: [
                  { speaker: 'ai', text: 'Explain database indexing.' },
                  { speaker: 'candidate', text: 'B-trees speed up lookups.' },
                ],
              },
              evaluation: { score: 85, explanation: 'Clear indexing explanation.' },
              transitionPhrase: 'Great explanation.',
              nextQuestion: {
                index: 1,
                question: 'What write trade-offs do indexes introduce?',
                skill: 'Databases',
                sourceLabel: 'AI-Generated Adaptive Follow-Up',
                isAiGenerated: true,
                isFollowUp: true,
              },
            },
          },
        };
      }
      if (url === '/live-interviews/sess-1/complete') {
        return {
          data: {
            success: true,
            data: {
              _id: 'sess-1',
              companyName: 'SAMPLE Nimbus Cloud Labs',
              targetRole: 'Software Engineer',
              interviewType: 'technical',
              difficulty: 'medium',
              status: 'completed',
              createdAt: new Date().toISOString(),
              questions: [{ index: 0, question: 'Explain database indexing.', skill: 'Databases', sourceLabel: 'AI-Generated', isAiGenerated: true }],
              transcripts: [{ questionIndex: 0, inputMode: 'typed', durationSeconds: 20, finalAnswer: 'B-trees speed up lookups.' }],
              answerEvaluations: [{ questionIndex: 0, score: 85, explanation: 'Good answer.', turnSpeechMetrics: { wordCount: 4 } }],
              communicationMetrics: { wordsPerMinute: 120, totalWords: 4, fillerWordCount: 0, fillerWordPercent: 0, avgAnswerLengthWords: 4, speakingDurationSeconds: 20, measurablePauseDurationSeconds: 0, vocabularyVariety: 90, clarityIndicator: 85 },
              visualPresentationMetrics: { enabled: false },
              reportSummary: { overallAnswerScore: 85, technicalScore: 85, hrBehavioralScore: 80, projectExplanationScore: 80, strongestAreas: ['Indexing'], weakestAreas: ['Metrics'], priorityImprovements: ['Add metrics'], recommendedNextSteps: ['Practice SQL'] },
            },
          },
        };
      }
      return { data: { success: true, data: {} } };
    });

    render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <LiveInterviewPage initialView="setup" />
        </ToastProvider>
      </QueryClientProvider>
    );

    const enterBtn = await screen.findByRole('button', { name: /Enter Live Interview Room/i });
    fireEvent.click(enterBtn);

    const qMatches = await screen.findAllByText(/Explain database indexing\./i);
    expect(qMatches.length).toBeGreaterThanOrEqual(1);

    const editor = screen.getByLabelText(/Live interview response editor/i);
    fireEvent.change(editor, { target: { value: 'B-trees speed up lookups using sorted pointers.' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit Answer & Continue/i }));

    expect(await screen.findByText(/What write trade-offs do indexes introduce\?/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /End & Generate Report/i }));
    await waitFor(() => {
      expect(screen.getByText(/Live Interview Report/i)).toBeInTheDocument();
      expect(screen.getByText(/Live interview completed!/i)).toBeInTheDocument();
    });

    getSpy.mockRestore();
    postSpy.mockRestore();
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
