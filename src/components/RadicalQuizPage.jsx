import QuizSession from './QuizSession.jsx';
import { radicalDeck } from '../lib/quizDecks.js';
import '../styles/colors-deck.css';

export default function RadicalQuizPage({ words = [], ...props }) {
  return <QuizSession deck={radicalDeck(words)} words={words} {...props} />;
}
