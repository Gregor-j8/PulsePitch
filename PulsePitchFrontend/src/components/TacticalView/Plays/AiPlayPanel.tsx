import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { Button } from '../../ui/Button';
import { PlayersInFormationDTO } from '../../../types';
import { useGeneratePlay } from '../../../hooks/usePlayGenerator';
import { GeneratePlayResponse, PlayScript } from '../../../managers/PlayGeneratorManager';

interface AiPlayPanelProps {
  players: PlayersInFormationDTO[];
  onPlayGenerated: (result: GeneratePlayResponse) => void;
}

export const AiPlayPanel = ({ players, onPlayGenerated }: AiPlayPanelProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [idea, setIdea] = useState('');
  const [feedback, setFeedback] = useState('');
  const [draftScript, setDraftScript] = useState<PlayScript | null>(null);
  const generatePlay = useGeneratePlay();

  const runGeneration = (previousScript?: PlayScript) => {
    generatePlay.mutate(
      {
        idea,
        players,
        previous_script: previousScript,
        feedback: previousScript ? feedback : undefined,
      },
      {
        onSuccess: (result) => {
          setDraftScript(result.script);
          setFeedback('');
          onPlayGenerated(result);
        },
      }
    );
  };

  const errorDetail = generatePlay.error?.response?.data?.detail;
  const errorMessage = errorDetail?.message
    ?? (generatePlay.error ? `Could not reach the AI service: ${generatePlay.error.message}` : null);

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
      <div
        className={`w-96 max-h-[70vh] overflow-y-auto bg-white rounded-lg shadow-xl border border-neutral-200 p-4 space-y-3 ${isOpen ? '' : 'hidden'}`}
      >
        <div className="flex justify-between items-center">
          <h3 className="font-semibold text-neutral-900">AI play generator</h3>
          <button
            className="text-neutral-500 hover:text-neutral-800"
            onClick={() => setIsOpen(false)}
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <textarea
          className="w-full border border-neutral-300 rounded-md px-3 py-2 text-sm"
          rows={4}
          placeholder="Describe a play, e.g. right back overlaps the winger and crosses for the striker"
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          disabled={generatePlay.isPending}
        />
        <Button
          variant="primary"
          fullWidth
          loading={generatePlay.isPending}
          disabled={!idea.trim()}
          onClick={() => runGeneration()}
        >
          Generate with AI
        </Button>

        {draftScript && (
          <div className="border-t border-neutral-200 pt-3 space-y-2">
            <p className="text-sm font-semibold text-neutral-800">
              Draft: {draftScript.name}
              <span className="block font-normal text-neutral-500">Click Save to keep it. Ctrl+Z undoes it.</span>
            </p>
            <ol className="text-sm text-neutral-700 list-decimal list-inside space-y-1">
              {draftScript.steps.map((step, index) => (
                <li key={index}>{step.description}</li>
              ))}
            </ol>
            <textarea
              className="w-full border border-neutral-300 rounded-md px-3 py-2 text-sm"
              rows={3}
              placeholder="What should change? e.g. make the winger cut inside instead"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              disabled={generatePlay.isPending}
            />
            <Button
              variant="outline"
              fullWidth
              loading={generatePlay.isPending}
              disabled={!feedback.trim()}
              onClick={() => runGeneration(draftScript)}
            >
              Adjust
            </Button>
          </div>
        )}

        {generatePlay.isPending && (
          <p className="text-sm text-neutral-500">Generating on your local model. This can take a minute or two.</p>
        )}

        {errorMessage && !generatePlay.isPending && (
          <div className="text-sm text-danger-700 bg-danger-50 rounded-md p-2">
            <p>{errorMessage}</p>
            {errorDetail?.problems && (
              <ul className="list-disc list-inside">
                {errorDetail.problems.map((problem) => <li key={problem}>{problem}</li>)}
              </ul>
            )}
          </div>
        )}
      </div>

      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-4 py-3 rounded-full shadow-lg bg-neutral-800 hover:bg-neutral-700 text-white font-medium transition-colors"
        title={isOpen ? 'Hide AI play generator' : 'Open AI play generator'}
      >
        <Sparkles className={`w-5 h-5 ${generatePlay.isPending ? 'animate-pulse' : ''}`} />
        {generatePlay.isPending ? 'Generating…' : 'AI Play'}
      </button>
    </div>
  );
};
