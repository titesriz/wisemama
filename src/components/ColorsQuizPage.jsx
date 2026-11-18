import QuizSession from './QuizSession.jsx';
import { COLORS_DECK } from '../lib/quizDecks.js';
import '../styles/colors-deck.css';

export default function ColorsQuizPage(props) {
  return <QuizSession deck={COLORS_DECK} {...props} />;
}
