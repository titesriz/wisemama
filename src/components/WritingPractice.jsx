import { useEffect, useMemo, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import AvatarRenderer from './AvatarRenderer.jsx';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { getParentModel } from '../lib/audioStore.js';
import { primeSound, speakHanzi } from '../lib/ttsFallback.js';
import { useCharacterStructure } from '../hooks/useCharacterStructure.js';
import { getTopLevelComponents } from '../lib/characterDecomposition.js';
import { parseWriterTransform, structureZones, zoneRect } from '../lib/structureGuide.js';
import { findCharacterStructure } from '../lib/characterStructure.js';
import { isDevMode } from '../config.js';
import { useScriptMode } from '../context/ScriptModeContext.jsx';
import { createSessionId, getProfileEvents, logQuizEvent } from '../lib/quizLog.js';
import { WRITING_LEVELS, WRITING_MAX_TRIES, writingStars, writingTolerance } from '../lib/trackProgress.js';
import WordCardPopover from './WordCardPopover.jsx';
import { useTianzigeGrid } from '../hooks/useTianzigeGrid.js';
import TianzigeToggle from './TianzigeToggle.jsx';

const CELEBRATION_EMOJIS = ['🎉', '👏', '🤩', '🙌', '🎊', '🥳', '✨', '🌟', '⭐️', '🏆', '🎆', '💫'];

function pickRandomCelebrationEmoji() {
  return CELEBRATION_EMOJIS[Math.floor(Math.random() * CELEBRATION_EMOJIS.length)];
}

function createStaticCharDataLoader(data) {
  return (_char, onLoad) => {
    onLoad(data);
  };
}

function filterCharacterData(data, strokeIndices = []) {
  if (!data || !Array.isArray(data.strokes) || !Array.isArray(data.medians)) return null;
  const sortedIndices = Array.from(new Set(strokeIndices))
    .filter((index) => Number.isInteger(index) && index >= 0 && index < data.strokes.length)
    .sort((a, b) => a - b);

  if (!sortedIndices.length) return null;

  const indexMap = new Map(sortedIndices.map((strokeIndex, nextIndex) => [strokeIndex, nextIndex]));
  return {
    strokes: sortedIndices.map((strokeIndex) => data.strokes[strokeIndex]),
    medians: sortedIndices.map((strokeIndex) => data.medians[strokeIndex]),
    radStrokes: Array.isArray(data.radStrokes)
      ? data.radStrokes.map((strokeIndex) => indexMap.get(strokeIndex)).filter((value) => Number.isInteger(value))
      : [],
  };
}

function buildComponentExercises(structure, fullCharData) {
  if (!structure || !Array.isArray(structure.matches) || !fullCharData) return [];

  return getTopLevelComponents(structure.decomposition)
    .map((component) => {
      const strokeIndices = structure.matches
        .map((match, strokeIndex) => ({ match, strokeIndex }))
        .filter(({ match }) => Array.isArray(match) && match[0] === component.index)
        .map(({ strokeIndex }) => strokeIndex);
      const charData = filterCharacterData(fullCharData, strokeIndices);
      if (!charData) return null;
      return {
        ...component,
        strokeIndices,
        firstStrokeIndex: strokeIndices[0],
        charData,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.firstStrokeIndex - b.firstStrokeIndex);
}

function formatTypeLabel(type = '') {
  const value = String(type || '').trim();
  if (!value) return 'autre';
  return value;
}

function getComponentRole(componentLabel = '', etymology = {}) {
  const label = String(componentLabel || '');
  const semantic = String(etymology?.semantic || '');
  const phonetic = String(etymology?.phonetic || '');

  if (semantic && (label === semantic || label.includes(semantic))) return 'semantique';
  if (phonetic && (label === phonetic || label.includes(phonetic))) return 'phonetique';

  if (etymology?.type === 'ideographic') return 'idee';
  if (etymology?.type) return 'autre';
  return '';
}

function buildStrokePreviewSteps(fullCharData) {
  if (!fullCharData?.strokes?.length) return [];
  return fullCharData.strokes.map((_, index) => ({
    index,
    strokes: fullCharData.strokes.slice(0, index + 1),
    latestMedian: fullCharData.medians?.[index] || [],
  }));
}

function buildMedianPolyline(median = [], transform) {
  if (!Array.isArray(median) || median.length < 2 || !transform) return '';
  const previewScale = 0.7;
  const centerX = 512;
  const centerY = 388;
  return median
    .map(([x, y]) => {
      const scaledX = centerX + ((x - centerX) * previewScale);
      const scaledY = centerY + ((y - centerY) * previewScale);
      const sx = transform.x + (scaledX * transform.scale);
      const sy = 92 - transform.y - (scaledY * transform.scale);
      return `${sx},${sy}`;
    })
    .join(' ');
}

export default function WritingPractice({
  variant = 'writing',
  hanzi,
  card,
  lessonId = '',
  lessonTitle,
  lessons = [],
  profile,
  parentProfile,
  writingDifficulty = 1,
  // 'facile' | 'moyen' | 'difficile' | 'dictee' from the lesson writing setup; null keeps the legacy per-difficulty behavior.
  writingMode = null,
  cardIndex = 0,
  totalCards = 0,
  onPrev,
  onNext,
  onOpenLessonText,
  onSelectLesson,
  onSwitchModule,
  onOpenRadical,
  onOpenWriting,
  onBack,
  onGoHome,
  onOpenAvatarEditor,
  shellHeader = false,
  standalone = false,
  embedded = false,
  onSuccess,
  // A track's Écriture (Anna, 2026-12-14): three stars a character, one a
  // level written without a mistake; a star won moves to the next level
  // (onChangeLevel), the third to the next character.
  starFlow = false,
  onChangeLevel,
}) {
  const [gridVisible, toggleGrid] = useTianzigeGrid();
  // « Structure » (Anna, 2026-12-16): the parts in colour and the stroke
  // numbers on the grid; it stays on from one character to the next.
  const [showStructure, setShowStructure] = useState(false);
  const [writerTransform, setWriterTransform] = useState('');
  const containerRef = useRef(null);
  const ghostContainerRef = useRef(null);
  const fullGhostContainerRef = useRef(null);
  const canvasWrapRef = useRef(null);
  const writerRef = useRef(null);
  const ghostWriterRef = useRef(null);
  const fullGhostWriterRef = useRef(null);
  const audioRef = useRef(null);
  const lessonPickerRef = useRef(null);
  const [renderKey, setRenderKey] = useState(0);
  const [quizActive, setQuizActive] = useState(false);
  const [showModel, setShowModel] = useState(writingDifficulty === 1);
  const [showLessonPicker, setShowLessonPicker] = useState(false);
  const [showCharInfo, setShowCharInfo] = useState(writingDifficulty <= 2);
  const [feedback, setFeedback] = useState('Trace directement sur le modele gris.');
  const [canvasSize, setCanvasSize] = useState(500);
  const [audioSrc, setAudioSrc] = useState('');
  const [fullCharData, setFullCharData] = useState(null);
  const [componentStepIndex, setComponentStepIndex] = useState(0);
  const [showStrokeArrows, setShowStrokeArrows] = useState(writingDifficulty === 1);
  const [showWorksheet, setShowWorksheet] = useState(false);
  const [worksheetSize, setWorksheetSize] = useState('medium');
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebrationEmoji, setCelebrationEmoji] = useState('');
  // Index of the *next* stroke to draw (highlighted in the preview band), not
  // the one just completed - starts at 0 (first stroke) so there's always a
  // clear "draw this one next" indicator.
  const [currentStrokeIndex, setCurrentStrokeIndex] = useState(0);
  // The character's card, opened from the top row.
  const [cardOpen, setCardOpen] = useState(false);
  const [mistakesByStroke, setMistakesByStroke] = useState({});
  const [isCharacterDone, setIsCharacterDone] = useState(false);
  const strokeStepRefs = useRef([]);
  const celebrationStepRef = useRef(null);
  const sounds = useUiSounds();
  const { convert } = useScriptMode();
  const isRadicalMode = variant === 'radical';
  // Standalone decks (Colors/Clothing/HSK/Radical, and the lesson vocab "Fiche"
  // writing entry) pass no writingMode, only writingDifficulty (1 = normal,
  // 3 = their own "Dictee"). Normalize both calling conventions to one mode so
  // every entry point into this screen behaves the same way instead of
  // drifting independently.
  const effectiveMode = writingMode
    || (writingDifficulty === 3 ? 'dictee' : writingDifficulty === 2 ? 'moyen' : 'facile');
  const targetChar = useMemo(() => {
    const first = Array.from(hanzi || '')[0];
    return first || '';
  }, [hanzi]);
  const structure = useCharacterStructure(targetChar);
  const structureComponents = structure?.components || [];
  const etymology = structure?.etymology || {};
  const etymologyType = formatTypeLabel(etymology.type);
  const etymologyHint = structure?.etymology?.hint || '';
  const strokePreviewSteps = useMemo(() => buildStrokePreviewSteps(fullCharData), [fullCharData]);
  const totalStrokes = fullCharData?.strokes?.length || 0;
  const strokePreviewTransform = useMemo(() => HanziWriter.getScalingTransform(92, 92, 10), []);
  const componentExercises = useMemo(
    () => (isRadicalMode ? buildComponentExercises(structure, fullCharData) : []),
    [fullCharData, isRadicalMode, structure],
  );
  const activeComponentExercise = isRadicalMode ? componentExercises[componentStepIndex] || null : null;
  const worksheetCells = useMemo(
    () => Array.from({ length: 8 }, (_, index) => ({
      id: index,
      mode: index === 0 ? 'model' : index <= 2 ? 'trace' : 'blank',
    })),
    [],
  );

  const handleQuizCompleteRef = useRef(null);
  // The character's stars (writingStars), and the one being won.
  const [stars, setStars] = useState(0);
  const [starBurst, setStarBurst] = useState(0);
  // The line under the burst (tolerance, warning) or over a missed try.
  const [starNote, setStarNote] = useState(null);
  const starTimerRef = useRef(null);
  // A dictée hint shown for this attempt (reset with the board).
  const dicteeHintRef = useRef(false);
  // Tries at this character and level, for the tolerance (writingTolerance).
  const attemptRef = useRef(0);
  useEffect(() => {
    setStars(starFlow ? writingStars(targetChar, getProfileEvents(profile?.id)) : 0);
    setStarBurst(0);
    setStarNote(null);
  }, [starFlow, targetChar, profile?.id]);
  useEffect(() => {
    attemptRef.current = 0;
    return () => window.clearTimeout(starTimerRef.current);
  }, [targetChar, effectiveMode]);
  // One writing session per visit to this screen, for the results journal.
  const writingSessionIdRef = useRef(createSessionId());

  const triggerCelebration = () => {
    setCelebrationEmoji(pickRandomCelebrationEmoji());
    setShowCelebration(true);
    window.setTimeout(() => {
      celebrationStepRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }, 50);
  };

  // TODO: manual tablet test needed before sharing — hanzi-writer leniency on last stroke behaves
  // differently with stylus vs finger, especially in difficulty-3 (no hint) mode. Verify onComplete
  // fires correctly and does not misfire on lift-off events on iPad/Android tablet.
  // Once written, the character is said (Anna, 2026-12-12): its recording
  // when there is one, else the device's voice, after the chime.
  const sayWrittenCharacter = () => {
    window.setTimeout(() => {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => speakHanzi(targetChar));
        return;
      }
      speakHanzi(targetChar);
    }, 450);
  };

  const handleQuizComplete = ({ totalMistakes = 0 } = {}) => {
    setQuizActive(false);
    const levelIndex = WRITING_LEVELS.indexOf(effectiveMode);
    const inStarFlow = starFlow && levelIndex >= 0 && !isRadicalMode;
    const attempt = inStarFlow ? (attemptRef.current += 1) : 0;
    const starWon = inStarFlow && totalMistakes <= writingTolerance(effectiveMode, attempt);
    // Every attempt goes to the results journal, passed or not (a star
    // needs at most 2 mistakes).
    logQuizEvent({
      profileId: profile?.id,
      deckId: lessonId || 'writing',
      sessionId: writingSessionIdRef.current,
      charId: card?.id || targetChar,
      hanzi: targetChar,
      questionType: isRadicalMode ? 'writing-structure' : `writing-${effectiveMode}`,
      correct: totalMistakes <= 2 && !dicteeHintRef.current,
      hintUsed: dicteeHintRef.current,
      mistakes: totalMistakes,
      ...(inStarFlow ? { star: starWon } : {}),
    });
    if (isRadicalMode) {
      if (totalMistakes <= 2) {
        const isLastComponent = componentStepIndex >= componentExercises.length - 1;
        if (isLastComponent) {
          setFeedback('Bravo ! Structure terminee.');
          sounds.playSuccess();
          sayWrittenCharacter();
          triggerCelebration();
          onSuccess?.(totalMistakes);
        } else {
          const nextComponent = componentExercises[componentStepIndex + 1];
          setFeedback(`Bravo ! Passe au composant ${nextComponent?.label || 'suivant'}.`);
          sounds.playSuccess();
          setComponentStepIndex((prev) => prev + 1);
        }
      } else {
        setFeedback('Bon effort. Reessaie ce composant.');
        sounds.playError();
      }
      return;
    }

    setIsCharacterDone(true);
    sayWrittenCharacter();
    if (inStarFlow) {
      window.clearTimeout(starTimerRef.current);
      if (starWon) {
        // The star fills, then the board clears for the next level.
        setStars((prev) => Math.max(prev, levelIndex + 1));
        setStarBurst(levelIndex + 1);
        const note = totalMistakes === 0
          ? null
          : effectiveMode === 'difficile' && totalMistakes >= 2
            ? { text: `Attention : ${totalMistakes} erreurs. Regarde bien l’ordre des traits.`, warn: true }
            : { text: `Avec ${totalMistakes} erreur, c’est validé.` };
        setStarNote(note);
        setFeedback(note?.text || 'Bravo ! Étoile gagnée.');
        sounds.playSuccess();
        onSuccess?.(totalMistakes);
        starTimerRef.current = window.setTimeout(() => {
          setStarBurst(0);
          setStarNote(null);
          if (levelIndex < WRITING_LEVELS.length - 1) onChangeLevel?.(WRITING_LEVELS[levelIndex + 1]);
          else onNext?.();
        }, 2200);
      } else if (attempt >= WRITING_MAX_TRIES) {
        // 5 tries: on to the next character; the end screen offers it again.
        const text = '5 essais : on passe au suivant. Tu pourras le refaire à la fin.';
        setStarNote({ text, miss: true });
        setFeedback(text);
        sounds.playError();
        starTimerRef.current = window.setTimeout(() => { setStarNote(null); onNext?.(); }, 2600);
      } else {
        const allowed = writingTolerance(effectiveMode, attempt + 1);
        const text = allowed
          ? `Essai ${attempt + 1}/${WRITING_MAX_TRIES} : ${allowed} erreur${allowed > 1 ? 's' : ''} acceptée${allowed > 1 ? 's' : ''}.`
          : `Essai ${attempt + 1}/${WRITING_MAX_TRIES} : sans erreur pour l’étoile.`;
        setStarNote({ text, miss: true });
        setFeedback(text);
        sounds.playError();
        starTimerRef.current = window.setTimeout(() => { setStarNote(null); setRenderKey((prev) => prev + 1); }, 2200);
      }
      return;
    }
    if (dicteeHintRef.current) {
      setFeedback('Avec l’indice : ce caractère sera à repratiquer.');
      sounds.playError();
      return;
    }
    if (totalMistakes <= 2) {
      setFeedback('Bravo ! Etoile gagnee.');
      sounds.playSuccess();
      triggerCelebration();
      onSuccess?.(totalMistakes);
    } else {
      setFeedback('Bon effort. Reessaie pour gagner une etoile.');
      sounds.playError();
    }
  };
  handleQuizCompleteRef.current = handleQuizComplete;

  useEffect(() => {
    if (!canvasWrapRef.current) return undefined;
    const element = canvasWrapRef.current;

    const updateSize = () => {
      const rect = element.getBoundingClientRect();
      // 160px at least: the board must leave room for Préc/Suiv on a small phone.
      const next = Math.max(160, Math.floor(Math.min(rect.width, rect.height || rect.width)));
      setCanvasSize((prev) => (prev === next ? prev : next));
    };

    updateSize();

    let observer;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateSize);
      observer.observe(element);
    } else {
      window.addEventListener('resize', updateSize);
    }

    window.addEventListener('orientationchange', updateSize);

    return () => {
      window.removeEventListener('orientationchange', updateSize);
      if (observer) observer.disconnect();
      else window.removeEventListener('resize', updateSize);
    };
  }, []);

  useEffect(() => {
    if (!targetChar) {
      setFullCharData(null);
      return undefined;
    }

    let isMounted = true;
    HanziWriter.loadCharacterData(targetChar)
      .then((data) => {
        if (isMounted) setFullCharData(data || null);
      })
      .catch(() => {
        if (isMounted) setFullCharData(null);
      });

    return () => {
      isMounted = false;
    };
  }, [targetChar]);

  useEffect(() => {
    setComponentStepIndex(0);
    setShowCelebration(false);
  }, [lessonId, card?.id, hanzi]);

  // The strip follows the stroke being written; a new character (its
  // steps arrive once its data loads) starts back at stroke 1.
  useEffect(() => {
    if (currentStrokeIndex === 0) {
      const strip = strokeStepRefs.current[0]?.parentElement;
      if (strip) strip.scrollLeft = 0;
      return;
    }
    // Only the strip scrolls: scrollIntoView also slid the whole page sideways.
    const step = strokeStepRefs.current[currentStrokeIndex];
    const strip = step?.parentElement;
    if (step && strip) {
      strip.scrollTo({ left: step.offsetLeft - strip.offsetLeft - (strip.clientWidth - step.offsetWidth) / 2, behavior: 'smooth' });
    }
  }, [currentStrokeIndex, strokePreviewSteps]);

  useEffect(() => {
    setShowModel(writingDifficulty === 1);
    setShowCharInfo(writingDifficulty <= 2);
    setShowStrokeArrows(writingDifficulty === 1);
  }, [lessonId, card?.id, hanzi, writingDifficulty]);

  useEffect(() => {
    if (!containerRef.current || !ghostContainerRef.current || !targetChar || !canvasSize) {
      return;
    }
    if (isRadicalMode && !activeComponentExercise?.charData) return;

    containerRef.current.innerHTML = '';
    ghostContainerRef.current.innerHTML = '';
    if (fullGhostContainerRef.current) {
      fullGhostContainerRef.current.innerHTML = '';
    }
    const dynamicPadding = Math.max(24, Math.min(60, Math.round(canvasSize * 0.12)));

    if (isRadicalMode && fullGhostContainerRef.current && fullCharData) {
      const fullGhostWriter = HanziWriter.create(fullGhostContainerRef.current, targetChar, {
        width: canvasSize,
        height: canvasSize,
        padding: dynamicPadding,
        showOutline: false,
        showCharacter: true,
        strokeAnimationSpeed: 1,
        delayBetweenStrokes: 180,
        drawingColor: 'rgba(0, 0, 0, 0)',
        strokeColor: 'rgba(0, 0, 0, 0.05)',
        outlineColor: 'rgba(0, 0, 0, 0)',
        highlightOnComplete: false,
        leniency: 1,
        charDataLoader: createStaticCharDataLoader(fullCharData),
      });
      fullGhostWriterRef.current = fullGhostWriter;
    }

    const ghostWriter = HanziWriter.create(ghostContainerRef.current, targetChar, {
      width: canvasSize,
      height: canvasSize,
      padding: dynamicPadding,
      showOutline: false,
      showCharacter: true,
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 180,
      drawingColor: 'rgba(0, 0, 0, 0)',
      strokeColor: isRadicalMode ? 'rgba(255, 111, 60, 0.28)' : 'rgba(0, 0, 0, 0.07)',
      outlineColor: 'rgba(0, 0, 0, 0)',
      highlightOnComplete: false,
      leniency: 1,
      ...(isRadicalMode && activeComponentExercise?.charData
        ? { charDataLoader: createStaticCharDataLoader(activeComponentExercise.charData) }
        : {}),
    });

    const writer = HanziWriter.create(containerRef.current, targetChar, {
      width: canvasSize,
      height: canvasSize,
      padding: dynamicPadding,
      showOutline: false,
      showCharacter: false,
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 180,
      drawingColor: '#ff6f3c',
      strokeColor: '#1f2a5a',
      outlineColor: '#e0e0e0',
      highlightOnComplete: true,
      leniency: 1,
      ...(isRadicalMode && activeComponentExercise?.charData
        ? { charDataLoader: createStaticCharDataLoader(activeComponentExercise.charData) }
        : {}),
    });

    ghostWriterRef.current = ghostWriter;
    writerRef.current = writer;
    dicteeHintRef.current = false;
    setCurrentStrokeIndex(0);
    setMistakesByStroke({});
    setIsCharacterDone(false);
    setShowCelebration(false);
    setFeedback(
      isRadicalMode
        ? `Trace le composant ${activeComponentExercise?.label || ''}.`
        : 'Trace directement sur le modele gris.',
    );

    writer.quiz({
      leniency: 1,
      // Dictée: still nothing after 3 tries on a stroke, its hint shows -
      // and the character is not validated (Anna, 2026-12-14).
      showHintAfterMisses: writingDifficulty === 1 ? 1 : writingDifficulty === 2 || effectiveMode === 'dictee' ? 3 : false,
      onMistake: (strokeData) => {
        const strokeNum = strokeData?.strokeNum ?? 0;
        setMistakesByStroke((prev) => ({ ...prev, [strokeNum]: (prev[strokeNum] || 0) + 1 }));
        if (effectiveMode === 'dictee' && (strokeData?.mistakesOnStroke || 0) >= 3) {
          dicteeHintRef.current = true;
          setFeedback('Indice : suis le trait. Ce caractère ne sera pas validé.');
          return;
        }
        setFeedback(isRadicalMode ? 'Continue, tu es presque sur ce composant.' : 'Continue, tu es presque.');
      },
      onCorrectStroke: (strokeData) => {
        if (!isRadicalMode) setCurrentStrokeIndex(Math.min(strokeData.strokeNum + 1, totalStrokes - 1));
      },
      onComplete: (result) => handleQuizCompleteRef.current(result),
    });
    setQuizActive(true);

    return () => {
      ghostWriterRef.current = null;
      writerRef.current = null;
      fullGhostWriterRef.current = null;
      if (fullGhostContainerRef.current) {
        fullGhostContainerRef.current.innerHTML = '';
      }
      if (ghostContainerRef.current) {
        ghostContainerRef.current.innerHTML = '';
      }
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };
  }, [targetChar, renderKey, canvasSize, isRadicalMode, activeComponentExercise, fullCharData, writingDifficulty, effectiveMode]);

  const showStrokeOrder = async () => {
    sounds.playTap();
    if (isRadicalMode && fullGhostWriterRef.current) {
      const previousShowModel = showModel;
      setQuizActive(false);
      setShowModel(true);
      setFeedback('Observe l ordre des traits, un trait de plus a chaque etape.');
      await fullGhostWriterRef.current.animateCharacter();
      setShowModel(previousShowModel);
      startQuiz();
      return;
    }

    if (!writerRef.current) {
      return;
    }

    setQuizActive(false);
    setFeedback('Observe bien les traits, puis essaie de tracer.');
    if (totalStrokes) {
      for (let strokeNum = 0; strokeNum < totalStrokes; strokeNum += 1) {
        setCurrentStrokeIndex(strokeNum);
        // eslint-disable-next-line no-await-in-loop
        await new Promise((resolve) => writerRef.current.animateStroke(strokeNum, { onComplete: resolve }));
      }
    } else {
      await writerRef.current.animateCharacter();
    }
    startQuiz();
  };

  const clearCanvas = () => {
    sounds.playTap();
    setFeedback('Canvas efface. Recommence calmement.');
    setRenderKey((prev) => prev + 1);
  };

  const showHint = () => {
    sounds.playTap();
    setShowModel(true);
    setFeedback('Indice visible quelques instants.');
    window.setTimeout(() => {
      setShowModel(false);
      setFeedback('A toi de tracer sans le modele.');
    }, 1600);
  };

  const startQuiz = () => {
    sounds.playTap();
    if (!writerRef.current || quizActive) {
      return;
    }

    setQuizActive(true);
    setCurrentStrokeIndex(0);
    setShowCelebration(false);
    setFeedback(isRadicalMode ? `A toi de tracer ${activeComponentExercise?.label || 'ce composant'}.` : 'A toi de tracer dans le bon ordre.');

    writerRef.current.quiz({
      leniency: 1,
      showHintAfterMisses: writingDifficulty === 1 ? 1 : writingDifficulty === 2 ? 3 : false,
      onMistake: () => {
        setFeedback(isRadicalMode ? 'Continue, tu es presque sur ce composant.' : 'Continue, tu es presque.');
      },
      onCorrectStroke: (strokeData) => {
        if (!isRadicalMode) setCurrentStrokeIndex(Math.min(strokeData.strokeNum + 1, totalStrokes - 1));
      },
      onComplete: (result) => handleQuizCompleteRef.current(result),
    });
  };

  const playCardAudio = () => {
    sounds.playTap();
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => speakHanzi(targetChar));
      return;
    }
    speakHanzi(targetChar);
  };

  useEffect(() => {
    let isMounted = true;
    let objectUrl = '';

    const resolveAudio = async () => {
      if (!lessonId || !card?.id) {
        if (isMounted) setAudioSrc(card?.audioUrl || '');
        return;
      }
      const cardKey = `${lessonId}:${card.id}`;
      try {
        const parentModel = await getParentModel(cardKey);
        if (parentModel?.blob) {
          objectUrl = URL.createObjectURL(parentModel.blob);
          if (isMounted) setAudioSrc(objectUrl);
          return;
        }
      } catch {
        // fallthrough to card audio
      }
      const fallback = card?.audioUrl || '';
      if (isMounted) setAudioSrc(fallback);
    };

    resolveAudio();

    return () => {
      isMounted = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [lessonId, card?.id, card?.audioUrl]);

  useEffect(() => {
    setShowCharInfo(effectiveMode !== 'dictee');
  }, [lessonId, card?.id, hanzi, effectiveMode]);

  const profileLabel = profile?.role === 'parent' ? 'Parent' : 'Kid';
  const availableLessons = lessons.length ? lessons : [{ id: lessonId || 'current', title: lessonTitle || 'Lecon', cards: [] }];

  useEffect(() => {
    if (!showLessonPicker) return undefined;

    const handlePointerDown = (event) => {
      if (!lessonPickerRef.current?.contains(event.target)) {
        setShowLessonPicker(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [showLessonPicker]);

  const strokeBand = !isRadicalMode ? (
    <div className="stroke-preview-band">
      {showStrokeArrows && strokePreviewSteps.length ? strokePreviewSteps.map((step) => (
        <div
          key={step.index}
          ref={(el) => { strokeStepRefs.current[step.index] = el; }}
          className={`radical-stroke-step ${step.index === currentStrokeIndex && !showCelebration && !isCharacterDone ? 'radical-stroke-step-current' : ''}`}
        >
          <svg viewBox="0 0 92 92" className="radical-stroke-step-canvas" aria-label={`Trait ${step.index + 1}`}>
            <rect x="1" y="1" width="90" height="90" rx="14" fill="#fff" stroke="#e7ebf2" />
            <line x1="46" y1="8" x2="46" y2="84" stroke="#e7ebf2" strokeDasharray="4 4" />
            <line x1="8" y1="46" x2="84" y2="46" stroke="#e7ebf2" strokeDasharray="4 4" />
            <g transform={strokePreviewTransform.transform}>
              <g transform="translate(512 388) scale(0.7) translate(-512 -388)">
                {step.strokes.map((strokePath, strokeIndex) => (
                  <path
                    key={`${step.index}-${strokeIndex}`}
                    d={strokePath}
                    fill={
                      step.index === currentStrokeIndex && strokeIndex === step.index && !isCharacterDone
                        ? '#ff6b6b'
                        : '#111111'
                    }
                    stroke="none"
                  />
                ))}
              </g>
            </g>
          </svg>
          <div className="radical-stroke-step-count">{step.index + 1}</div>
        </div>
      )) : null}
      {showCelebration ? (
        <div ref={celebrationStepRef} className="radical-stroke-step writing-celebration-step">
          <div className="radical-stroke-step-canvas writing-celebration-step-canvas" aria-label="Bravo">
            <span className="writing-celebration-emoji">{celebrationEmoji}</span>
          </div>
          <div className="writing-celebration-label">Bravo !</div>
        </div>
      ) : null}
    </div>
  ) : null;

  // Facile's top row (card, stroke count, side panel) is shared by every lesson mode,
  // and now by the standalone decks too (effectiveMode normalizes both callers).
  const isRowLayout = !embedded && !isRadicalMode;
  const showStrokeCount = effectiveMode === 'facile' || effectiveMode === 'moyen';
  // Facile keeps every aid; the other modes strip them progressively.
  const showGuideAndAnimate = effectiveMode === 'facile';
  const isDicteeMode = effectiveMode === 'dictee';
  // The zones of « Écrire par zone » (structure.css look, structureGuide.js);
  // null for a character with a single part: the button is then greyed.
  const structureGuide = useMemo(
    () => (fullCharData && structure ? structureZones(targetChar, fullCharData, findCharacterStructure) : null),
    [targetChar, structure, fullCharData],
  );
  const canShowStructure = !isDicteeMode && !isRadicalMode;
  // Dictée: arriving on a character plays its sound, once (Anna, 2026-12-16).
  // Waits for the recording to be resolved (a new audioSrc re-arms the timer).
  const dicteeSaidRef = useRef('');
  useEffect(() => {
    if (!isDicteeMode || !targetChar || dicteeSaidRef.current === targetChar) return undefined;
    const timer = window.setTimeout(() => {
      dicteeSaidRef.current = targetChar;
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => speakHanzi(targetChar));
        return;
      }
      speakHanzi(targetChar);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [isDicteeMode, targetChar, audioSrc]);
  const structureOn = showStructure && canShowStructure && Boolean(structureGuide);
  // The writer's own placement of the 1024 box, read once it has drawn.
  useEffect(() => {
    if (!structureOn) return undefined;
    const timer = window.setTimeout(() => {
      const group = [...(containerRef.current?.querySelectorAll('svg g') || [])]
        .find((el) => /scale\(/.test(el.getAttribute('transform') || ''));
      setWriterTransform(group?.getAttribute('transform') || '');
    }, 60);
    return () => window.clearTimeout(timer);
  }, [structureOn, targetChar, renderKey, canvasSize, fullCharData]);
  const placed = structureOn ? parseWriterTransform(writerTransform) : null;
  // The zone of the stroke being written, lit (none once written).
  const activeZone = structureOn && !isCharacterDone ? (structureGuide.groups[currentStrokeIndex] ?? -1) : -1;
  const toggleStructure = () => {
    sounds.playTap();
    setShowStructure((prev) => !prev);
  };
  // Moyen: a single comment in the guide's slot, shown once the character is written.
  // It names the stroke that gave the most trouble.
  const worstStrokeEntry = Object.entries(mistakesByStroke).sort((a, b) => b[1] - a[1])[0];
  const analysisPanel = effectiveMode === 'moyen' && !isRadicalMode && !embedded ? (
    <div className="writing-analysis" aria-live="polite">
      {isCharacterDone ? (
        <span className="writing-analysis-line">
          {worstStrokeEntry ? `Attention au trait ${Number(worstStrokeEntry[0]) + 1}` : 'Parfait, aucune erreur !'}
        </span>
      ) : null}
    </div>
  ) : null;
  const isMoyenMode = effectiveMode === 'moyen';
  const hintButton = writingDifficulty === 2 ? (
    <button type="button" className="writing-action-btn ui-pressable" onClick={showHint}>
      <span>💡</span>
      <small>Hint</small>
    </button>
  ) : null;

  return (
    <section
      className={`writing-screen ${embedded ? 'writing-screen-embedded' : ''}`}
      aria-label={isRadicalMode ? 'Atelier radical tablette' : 'Atelier d ecriture tablette'}
    >
      {!embedded && !shellHeader ? (
        <section ref={lessonPickerRef} className="writing-header-shell">
          <div className="current-lesson-card writing-header-card">
            <div className="lesson-header lesson-header-with-avatar lesson-text-topbar">
              <button
                type="button"
                className="lesson-home-logo app-logo ui-pressable"
                onClick={() => {
                  sounds.playTap();
                  if (onGoHome) onGoHome();
                  else if (onBack) onBack();
                  else onSwitchModule?.('flashcards');
                }}
                aria-label="Retour landing"
              >
                文
              </button>
              <div className="lesson-info lesson-text-title-block">
                <span className="lesson-text-mode-label">{isRadicalMode ? 'Radical' : 'Écriture'}</span>
                <h3 className="lesson-title lesson-text-card-title">{lessonTitle || 'Lecon'}</h3>
              </div>
              <button
                type="button"
                className="change-lesson-btn icon-only ui-pressable"
                onClick={() => {
                  sounds.playTap();
                  setShowLessonPicker((prev) => !prev);
                }}
                aria-label="Changer de lecon"
              >
                🗂️
              </button>
              <button
                type="button"
                className="lesson-avatar lesson-avatar-single lesson-avatar-btn ui-pressable"
                aria-label="Modifier l'avatar de l'enfant"
                onClick={() => {
                  sounds.playTap();
                  onOpenAvatarEditor?.();
                }}
              >
                <AvatarRenderer
                  config={profile?.avatar}
                  size={48}
                  className="landing-avatar-circle"
                  alt={`Avatar ${profile?.name || profileLabel}`}
                  loading="eager"
                />
              </button>
            </div>
            {showLessonPicker ? (
              <div
                className="lesson-picker-dropdown"
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => event.stopPropagation()}
              >
                {availableLessons.map((lesson) => (
                  <button
                    key={lesson.id}
                    type="button"
                    className={`lesson-option ui-pressable ${lesson.id === lessonId ? 'active' : ''}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      sounds.playTap();
                      setShowLessonPicker(false);
                      onSelectLesson?.(lesson.id);
                    }}
                  >
                    <div className="option-preview">{lesson.coverImage ? <img src={lesson.coverImage} alt="" /> : <span>📘</span>}</div>
                    <div className="option-info">
                      <strong>{lesson.order ? `${lesson.order}. ` : ''}{lesson.title || 'Lecon'}</strong>
                      <span className="option-meta">{lesson.cards?.length || 0} cartes</span>
                    </div>
                    {lesson.id === lessonId ? <span className="checkmark">✓</span> : null}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {isRowLayout ? (
        <div className={`writing-top-row`}>
          <div className="writing-char-block">
            <div className="writing-char-reveal-full">
              {/* Tapping the character opens its card (the meaning is read
                  there); in dictation it would give the answer away. */}
              <button
                type="button"
                className="writing-char-reveal writing-char-reveal-toggle ui-pressable"
                onClick={() => {
                  if (isDicteeMode) return;
                  sounds.playTap();
                  setShowCharInfo(true);
                  setCardOpen(true);
                }}
                aria-label={isDicteeMode ? undefined : `Ouvrir la fiche de ${targetChar}`}
              >
                <span className="writing-char-reveal-pinyin">
                  {card?.pinyinEnabled === false ? '' : formatPinyinDisplay(card?.pinyin || '')}
                </span>
                {isDicteeMode ? null : showCharInfo ? (
                  <span className="writing-char-reveal-hanzi">{convert(targetChar)}</span>
                ) : (
                  <span className="writing-char-reveal-label">Voir le caractere</span>
                )}
              </button>
              {/* The 🔊 moved to the action column (Anna, 2026-12-14). */}
            </div>
            {starFlow ? (
              // Its three stars, one a level (Anna, 2026-12-14), are also the
              // level picker: the current one ringed, a tap goes straight to
              // a level (difficile included). One small row, so the strokes
              // keep their room on a phone.
              <div className="writing-char-stars" role="radiogroup" aria-label={`Niveau, ${stars} étoile${stars > 1 ? 's' : ''} sur 3`}>
                {WRITING_LEVELS.map((level, index) => (
                  <button
                    key={level}
                    type="button"
                    role="radio"
                    aria-checked={level === effectiveMode}
                    aria-label={`${{ facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile' }[level]}${index < stars ? ', étoile gagnée' : ''}`}
                    className={`writing-char-star ui-pressable${index < stars ? ' is-on' : ''}${level === effectiveMode ? ' is-current' : ''}${starBurst === index + 1 ? ' is-bursting' : ''}`}
                    onClick={() => {
                      if (level === effectiveMode) return;
                      sounds.playTap();
                      window.clearTimeout(starTimerRef.current);
                      onChangeLevel?.(level);
                    }}
                  >
                    ★
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          {isDicteeMode ? (
            // Dictation: what to write, without the character - its meaning
            // and its sound.
            <div className="writing-dictee-context">
              <button
                type="button"
                className="writing-dictee-sound ui-pressable"
                onClick={playCardAudio}
                disabled={!audioSrc && !targetChar}
              >
                🔊 Écouter
              </button>
              {card?.french ? <span className="writing-dictee-meaning">{card.french}</span> : null}
            </div>
          ) : null}
          {showStrokeCount ? (
            <div className="writing-stroke-count-box" aria-label="Nombre de traits">
              <strong>{totalStrokes || '…'}</strong>
              <span>{totalStrokes > 1 ? 'traits' : 'trait'}</span>
            </div>
          ) : null}
          {isMoyenMode ? analysisPanel : strokeBand}
          {audioSrc ? <audio ref={audioRef} src={audioSrc} preload="auto" /> : null}
        </div>
      ) : null}

      {!embedded && !isRowLayout ? (
        <div className="writing-card-info">
          <button
            type="button"
            className="writing-char-reveal ui-pressable"
            onClick={() => {
              if (isDicteeMode) return;
              sounds.playTap();
              setShowCharInfo((prev) => !prev);
            }}
          >
            <span className="writing-char-reveal-pinyin">
              {card?.pinyinEnabled === false ? '' : formatPinyinDisplay(card?.pinyin || '')}
            </span>
            {isDicteeMode ? null : showCharInfo ? (
              <>
                <span className="writing-char-reveal-hanzi">{convert(targetChar)}</span>
              </>
            ) : (
              <>
                <span className="writing-char-reveal-label">Voir le caractere</span>
              </>
            )}
          </button>
          <div className="writing-translation writing-translation-centered">
            <span>{card?.french || ''}</span>
            <small>{card?.english || ''}</small>
          </div>
          {isDevMode && !isRadicalMode && onOpenRadical ? (
            <button
              type="button"
              className="writing-meta-btn ui-pressable"
              onClick={() => {
                sounds.playTap();
                onOpenRadical();
              }}
            >
              Radicaux
            </button>
          ) : null}
          {isRadicalMode && onOpenWriting ? (
            <button
              type="button"
              className="writing-meta-btn ui-pressable"
              onClick={() => {
                sounds.playTap();
                onOpenWriting();
              }}
            >
              Ecriture
            </button>
          ) : null}
          {isDevMode ? (
            <button
              type="button"
              className="writing-sound-btn ui-pressable"
              onClick={playCardAudio}
              disabled={!audioSrc && !targetChar}
            >
              Son
            </button>
          ) : null}
          {audioSrc ? <audio ref={audioRef} src={audioSrc} preload="auto" /> : null}
        </div>
      ) : null}

      {!embedded && isRadicalMode ? (
        <section className="radical-lesson-panel" aria-label="Informations caractere">
          <div className="radical-panel-block">
            <span className="radical-panel-label">Etape</span>
            <div className="radical-step-chip">
              {componentExercises.length ? `${componentStepIndex + 1}/${componentExercises.length}` : '—'}
            </div>
          </div>
          <div className="radical-panel-block">
            <span className="radical-panel-label">Composant actuel</span>
            <div className="radical-pill-row">
              <span className="radical-pill radical-pill-primary">{activeComponentExercise?.label || '—'}</span>
            </div>
          </div>
          <div className="radical-panel-block">
            <span className="radical-panel-label">Radical</span>
            <div className="radical-pill-row">
              <span className="radical-pill radical-pill-primary">{structure?.radical || '—'}</span>
            </div>
          </div>
          <div className="radical-panel-block">
            <span className="radical-panel-label">Type</span>
            <div className="radical-type-chip">{etymologyType}</div>
          </div>
          <div className="radical-panel-block">
            <span className="radical-panel-label">Structure</span>
            <div className="radical-decomposition">{structure?.decomposition || '—'}</div>
          </div>
          <div className="radical-panel-block">
            <span className="radical-panel-label">Composants a tracer</span>
            <div className="radical-component-grid">
              {componentExercises.length ? componentExercises.map((component, index) => (
                <div
                  key={`${component.label}-${index}`}
                  className={`radical-component-card ${index === componentStepIndex ? 'radical-component-card-active' : ''}`}
                >
                  <span className={`radical-pill ${index === componentStepIndex ? 'radical-pill-active' : ''}`}>
                    {component.label}
                  </span>
                  <span className="radical-component-role">
                    {getComponentRole(component.label, etymology) || 'autre'}
                  </span>
                </div>
              )) : structureComponents.length ? structureComponents.map((component) => (
                <div key={component} className="radical-component-card">
                  <span className="radical-pill">{component}</span>
                  <span className="radical-component-role">
                    {getComponentRole(component, etymology) || 'autre'}
                  </span>
                </div>
              )) : <span className="radical-empty">Aucun composant disponible</span>}
            </div>
          </div>
          {etymologyHint ? (
            <div className="radical-panel-block">
              <span className="radical-panel-label">Indice</span>
              <p className="radical-etymology">{etymologyHint}</p>
            </div>
          ) : null}
          {strokePreviewSteps.length ? (
            <div className="radical-panel-block">
              <div className="radical-stroke-header">
                <span className="radical-panel-label">Ordre des traits</span>
                <button
                  type="button"
                  className={`lesson-text-control-btn ui-pressable ${showStrokeArrows ? 'active' : ''}`}
                  onClick={() => setShowStrokeArrows((prev) => !prev)}
                >
                  Flèches
                </button>
              </div>
              <div className="radical-stroke-sequence">
                {strokePreviewSteps.map((step) => (
                  <div key={step.index} className="radical-stroke-step">
                    <div className="radical-stroke-step-count">{step.index + 1}</div>
                    <svg
                      viewBox="0 0 92 92"
                      className="radical-stroke-step-canvas"
                      aria-label={`Trait ${step.index + 1}`}
                    >
                      <rect x="1" y="1" width="90" height="90" rx="14" fill="#fff" stroke="#e7ebf2" />
                      <line x1="46" y1="8" x2="46" y2="84" stroke="#e7ebf2" strokeDasharray="4 4" />
                      <line x1="8" y1="46" x2="84" y2="46" stroke="#e7ebf2" strokeDasharray="4 4" />
                      <g transform={strokePreviewTransform.transform}>
                        <g transform="translate(512 388) scale(0.7) translate(-512 -388)">
                          {step.strokes.map((strokePath, strokeIndex) => (
                            <path
                              key={`${step.index}-${strokeIndex}`}
                              d={strokePath}
                              fill={strokeIndex === step.index ? '#ff6b6b' : '#111111'}
                              stroke="none"
                            />
                          ))}
                        </g>
                      </g>
                      {showStrokeArrows && step.latestMedian?.length >= 2 ? (
                        <>
                          <defs>
                            <marker
                              id={`stroke-arrow-${step.index}`}
                              viewBox="0 0 10 10"
                              refX="6.5"
                              refY="5"
                              markerWidth="3.2"
                              markerHeight="3.2"
                              orient="auto-start-reverse"
                            >
                              <path d="M 0 0 L 10 5 L 0 10 z" fill="#111111" />
                            </marker>
                          </defs>
                          <polyline
                            points={buildMedianPolyline(step.latestMedian, strokePreviewTransform)}
                            fill="none"
                            stroke="#ff6b6b"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            markerEnd={`url(#stroke-arrow-${step.index})`}
                          />
                        </>
                      ) : null}
                    </svg>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {isRowLayout ? null : analysisPanel || strokeBand}

      <div className="writing-area">
        <div className="writing-canvas-container" ref={canvasWrapRef} onPointerDown={() => primeSound(audioRef.current)}>
          {gridVisible ? (<div className="writing-guide-grid" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>) : null}
          {isRadicalMode ? (
            <div
              className="writer-full-layer"
              style={{ display: showModel ? 'block' : 'none' }}
              ref={fullGhostContainerRef}
            />
          ) : null}
          <div
            className="writer-ghost-layer"
            style={{ display: showModel ? 'block' : 'none' }}
            ref={ghostContainerRef}
          />
          {structureOn && placed ? (
            <svg className="writer-structure-layer" aria-hidden="true">
              {/* A guide (Anna, 2026-12-16): only the zone of the part being
                  written, the next one once it is done; no sentence. */}
              {activeZone >= 0 ? (
                <rect className="writer-zone is-active" rx="8" {...zoneRect(structureGuide.boxes[activeZone], placed)} />
              ) : null}
            </svg>
          ) : null}
          <div className="writer-box writer-box-large" ref={containerRef} />
          {starBurst || starNote?.miss ? (
            <div className={`writing-star-burst${starNote?.miss ? ' is-miss' : ''}`} aria-live="polite">
              {starNote?.miss ? null : <span className="writing-star-burst-star" aria-hidden="true">★</span>}
              <span className="writing-star-burst-label">{starNote?.miss ? 'Presque !' : 'Bravo !'}</span>
              {starNote ? (
                <span className={`writing-star-burst-note${starNote.warn ? ' is-warn' : ''}`}>{starNote.text}</span>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="writing-action-buttons">
          {/* « Son » above the grid button, easy to tap (Anna, 2026-12-14). */}
          <button
            type="button"
            className="writing-action-btn writing-action-sound ui-pressable"
            onClick={playCardAudio}
            disabled={!audioSrc && !targetChar}
          >
            <span aria-hidden="true">🔊</span>
            <small>Son</small>
          </button>
          <TianzigeToggle visible={gridVisible} onToggle={toggleGrid} variant="action" />
          {canShowStructure ? (
            <button
              type="button"
              className={`writing-action-btn writing-action-structure ui-pressable${structureOn ? ' is-on' : ''}`}
              onClick={toggleStructure}
              aria-pressed={structureOn}
              disabled={!structureGuide}
            >
              <span aria-hidden="true">🧩</span>
              <small>Structure</small>
            </button>
          ) : null}
          {showGuideAndAnimate ? (
          <button type="button" className="writing-action-btn ui-pressable" onClick={showStrokeOrder}>
            <span>▶️</span>
            <small>Animer</small>
          </button>
          ) : null}
          {isMoyenMode ? hintButton : null}
          <button type="button" className="writing-action-btn ui-pressable" onClick={clearCanvas}>
            <span>🔄</span>
            <small>Effacer</small>
          </button>
          {isMoyenMode ? null : hintButton}
        </div>
      </div>


      {!embedded ? (
        <>
          <div className="writing-bottom-nav">
            <button type="button" className="writing-nav-btn ui-pressable" onClick={onPrev}>
              ◄ Prec
            </button>
            <div className="writing-counter">
              {Math.max(1, cardIndex + 1)}/{Math.max(1, totalCards)}
            </div>
            <button type="button" className="writing-nav-btn ui-pressable" onClick={onNext}>
              {cardIndex + 1 >= totalCards ? 'Terminer ✓' : 'Suiv ►'}
            </button>
          </div>
        </>
      ) : null}

      {showWorksheet ? (
        <div className="modal-overlay" onClick={() => setShowWorksheet(false)}>
          <section
            className="modal-card worksheet-modal"
            onClick={(event) => event.stopPropagation()}
            aria-label="Fiche d ecriture"
          >
            <div className="modal-head">
              <div className="worksheet-head-copy">
                <strong>Fiche d écriture</strong>
                <span>{targetChar} · {formatPinyinDisplay(card?.pinyin || '')}</span>
              </div>
              <button
                type="button"
                className="lesson-text-control-btn ui-pressable"
                onClick={() => setShowWorksheet(false)}
              >
                Fermer
              </button>
            </div>
            <div className="worksheet-sheet">
              <div className="worksheet-title-row">
                <div className="worksheet-char-badge">{targetChar}</div>
                <div className="worksheet-translation-copy">
                  <strong>{card?.french || ''}</strong>
                  <span>{card?.english || ''}</span>
                </div>
                <div className="worksheet-size-switch">
                  <button
                    type="button"
                    className={`lesson-text-control-btn ui-pressable ${worksheetSize === 'medium' ? 'active' : ''}`}
                    onClick={() => setWorksheetSize('medium')}
                  >
                    Moyen
                  </button>
                  <button
                    type="button"
                    className={`lesson-text-control-btn ui-pressable ${worksheetSize === 'small' ? 'active' : ''}`}
                    onClick={() => setWorksheetSize('small')}
                  >
                    Petit
                  </button>
                </div>
              </div>
              <div className={`worksheet-grid worksheet-grid-${worksheetSize}`}>
                {worksheetCells.map((cell) => (
                  <div key={cell.id} className={`worksheet-cell worksheet-cell-${cell.mode}`}>
                    <div className="worksheet-crosshair" aria-hidden="true">
                      <span />
                      <span />
                    </div>
                    {cell.mode !== 'blank' ? (
                      <div className={`worksheet-char worksheet-char-${cell.mode}`}>{targetChar}</div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      ) : null}
      {cardOpen && targetChar ? (
        <WordCardPopover
          hanzi={targetChar}
          lessonWords={[{ hanzi: targetChar, pinyin: card?.pinyin || '', french: card?.french || '', english: card?.english || '' }]}
          onClose={() => setCardOpen(false)}
        />
      ) : null}
    </section>
  );
}
