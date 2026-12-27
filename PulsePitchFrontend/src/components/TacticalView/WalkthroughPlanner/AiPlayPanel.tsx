import { useEffect, useRef, useState } from 'react';
import { Button, Textarea } from '../../ui';
import { PlayersInFormationDTO } from '../../../types';
import { useGeneratePlay } from '../../../hooks/usePlayGenerator';
import { GeneratePlayResponse, PlayScript, ZonePlay } from '../../../managers/PlayGeneratorManager';
import { PlayChanges, describePlayChanges } from '../../../utils/playDiff';

interface AiPlayPanelProps {
  players: PlayersInFormationDTO[];
  onPlayGenerated: (result: GeneratePlayResponse) => void;
  onBusyChange: (isBusy: boolean) => void;
}

export const AiPlayPanel = ({ players, onPlayGenerated, onBusyChange }: AiPlayPanelProps) => {
  const [idea, setIdea] = useState('');
  const [feedback, setFeedback] = useState('');
  const [draftScript, setDraftScript] = useState<PlayScript | null>(null);
  const [draftPlan, setDraftPlan] = useState<ZonePlay | null>(null);
  const [draftAttempts, setDraftAttempts] = useState(1);
  const [draftAutoFilled, setDraftAutoFilled] = useState<string[]>([]);
  const [draftUnderstood, setDraftUnderstood] = useState<string[]>([]);
  const [draftBallPathFromIdea, setDraftBallPathFromIdea] = useState(false);
  const [editingIdea, setEditingIdea] = useState(true);
  const [lastAdjustment, setLastAdjustment] = useState<{ feedback: string; changes: PlayChanges } | null>(null);
  const generatePlay = useGeneratePlay();
  const panelBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    onBusyChange(generatePlay.isPending);
  }, [generatePlay.isPending, onBusyChange]);

  const runGeneration = (previousPlan?: ZonePlay) => {
    generatePlay.mutate(
      {
        idea,
        players,
        previous_plan: previousPlan,
        feedback: previousPlan ? feedback : undefined,
      },
      {
        onSuccess: (result) => {
          setLastAdjustment(previousPlan
            ? { feedback, changes: describePlayChanges(previousPlan, result.plan, players) }
            : null);
          setEditingIdea(false);
          setDraftScript(result.script);
          setDraftPlan(result.plan);
          setDraftAttempts(result.attempts);
          setDraftAutoFilled(result.auto_filled);
          setDraftUnderstood(result.understood);
          setDraftBallPathFromIdea(result.ball_path_from_idea);
          setFeedback('');
          onPlayGenerated(result);
        },
      }
    );
  };

  const errorDetail = generatePlay.error?.response?.data?.detail;
  const errorMessage = errorDetail?.message
    ?? (generatePlay.error ? `Could not reach the AI service: ${generatePlay.error.message}` : null);
  const showingDraft = draftScript !== null && !editingIdea;
  const changedSteps = new Set(lastAdjustment?.changes.changedSteps ?? []);

  useEffect(() => {
    if (showingDraft) panelBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [showingDraft, lastAdjustment, generatePlay.isPending, errorMessage]);

  const statusMessages = (
    <>
      {generatePlay.isPending && (
        <p className="rounded-lg bg-neutral-100 px-3 py-2 text-xs text-neutral-600">
          Generating on your local model: first the attack, then the defense. This usually takes 1–3 minutes.
        </p>
      )}

      {errorMessage && !generatePlay.isPending && (
        <div className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">
          <p className="font-medium">{errorMessage}</p>
          {errorDetail?.problems && (
            <ul className="mt-1 list-disc list-inside text-xs space-y-0.5">
              {errorDetail.problems.map((problem) => <li key={problem}>{problem}</li>)}
            </ul>
          )}
        </div>
      )}
    </>
  );

  return (
    <div className="space-y-4">
      {editingIdea || !draftScript ? (
        <>
          <p className="text-xs text-neutral-500">Describe a play. The AI plans the attack, then a second pass plans the defense.</p>
          <Textarea
            label="Play idea"
            rows={4}
            placeholder="e.g. Our right back overlaps the winger, gets the ball wide and crosses for the striker"
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            disabled={generatePlay.isPending}
            className="text-sm"
          />
          <div className="flex gap-2">
            <Button
              variant="primary"
              fullWidth
              loading={generatePlay.isPending}
              disabled={!idea.trim()}
              onClick={() => runGeneration()}
            >
              Generate with AI
            </Button>
            {draftScript && !generatePlay.isPending && (
              <Button variant="outline" onClick={() => setEditingIdea(false)}>
                Cancel
              </Button>
            )}
          </div>
        </>
      ) : (
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs text-neutral-600">
            <span className="font-medium">Your idea:</span> {idea}
          </p>
          <Button variant="outline" size="sm" disabled={generatePlay.isPending} onClick={() => setEditingIdea(true)}>
            New play
          </Button>
        </div>
      )}

      {!showingDraft && statusMessages}

      {showingDraft && draftScript && (
        <div className="space-y-3 border-t border-neutral-200 pt-4">
          <div>
            <p className="text-sm font-semibold text-neutral-900">{draftScript.name}</p>
            <p className="text-xs text-neutral-500">
              {draftAttempts > 1 && `The AI fixed its own rule mistakes (${draftAttempts} tries). `}
              On the pitch now. Press Space to play it, Save to keep it, Ctrl+Z to undo.
            </p>
            {draftUnderstood.length > 0 && (
              <div className="mt-2 rounded-md border border-neutral-200 bg-neutral-50 p-2 text-xs text-neutral-600">
                <p className="font-medium">What the AI read from your idea:</p>
                <p className="mt-0.5">
                  {draftBallPathFromIdea
                    ? 'The ball’s path was built straight from this; the AI added the rest of the team’s runs.'
                    : 'The AI built the whole play, using this as a guide.'}
                </p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {draftUnderstood.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            )}
            {draftAutoFilled.length > 0 && (
              <div className="mt-2 rounded-md border border-neutral-200 bg-neutral-50 p-2 text-xs text-neutral-600">
                <p className="font-medium">The AI didn't plan all the team movement, so the team-shape fill added it:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {draftAutoFilled.map((note) => (
                    <li key={note}>{note.split(' (ids ')[0]}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <ol className="space-y-2">
            {draftScript.steps.map((step, index) => (
              <li
                key={index}
                className={`flex gap-3 rounded-lg border px-3 py-2 ${
                  changedSteps.has(index) ? 'border-primary-400 bg-primary-50' : 'border-neutral-200'
                }`}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-600 text-xs font-semibold text-white">
                  {index + 1}
                </span>
                <span className="text-sm text-neutral-800">
                  {changedSteps.has(index) && (
                    <span className="mr-1 rounded bg-primary-600 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                      Changed
                    </span>
                  )}
                  {step.description}
                </span>
              </li>
            ))}
          </ol>
          <Textarea
            label="Adjust it"
            rows={2}
            placeholder="e.g. have the winger cut inside instead"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            disabled={generatePlay.isPending}
            className="text-sm"
          />
          <Button
            variant="outline"
            fullWidth
            loading={generatePlay.isPending}
            disabled={!feedback.trim() || !draftPlan}
            onClick={() => draftPlan && runGeneration(draftPlan)}
          >
            Apply changes
          </Button>
          {statusMessages}
          {lastAdjustment && (
            <div
              className={`rounded-md border p-2 text-xs ${
                lastAdjustment.changes.lines.length > 0
                  ? 'border-primary-200 bg-primary-50 text-primary-800'
                  : 'border-warning-200 bg-warning-50 text-warning-800'
              }`}
            >
              <p className="font-medium">
                {lastAdjustment.changes.lines.length > 0 ? 'Adjusted' : 'Nothing changed'}: “{lastAdjustment.feedback}”
              </p>
              {lastAdjustment.changes.lines.length === 0 && (
                <p className="mt-0.5">The new play is the same as before. Try wording the change differently.</p>
              )}
              {lastAdjustment.changes.lines.length > 0 && !lastAdjustment.changes.ballPathChanged && (
                <p className="mt-0.5">The ball’s path is the same; only these runs changed.</p>
              )}
              {lastAdjustment.changes.lines.length > 0 && (
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {lastAdjustment.changes.lines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
      <div ref={panelBottomRef} />
    </div>
  );
};
