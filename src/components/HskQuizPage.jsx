import QuizSession from './QuizSession.jsx';
import { HSK_DECK } from '../lib/quizDecks.js';
import '../styles/hsk-quiz.css';

export default function HskQuizPage(props) {
  return <QuizSession deck={HSK_DECK} {...props} />;
}
