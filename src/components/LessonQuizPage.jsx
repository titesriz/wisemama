import QuizSession from './QuizSession.jsx';
import { lessonDeck } from '../lib/quizDecks.js';
import '../styles/lesson-quiz.css';

// allowedTypes restricts which question types a session draws from - the
// "Comprehension" (char/translation only) and "Ecouter" (sound only) test
// modes both reuse this same quiz, just with a narrower type set; defaults
// to every type for the original combined quiz.
export default function LessonQuizPage({ lessonId, lessonTitle, allowedTypes, ...props }) {
  return <QuizSession deck={lessonDeck({ lessonId, lessonTitle, allowedTypes })} {...props} />;
}
