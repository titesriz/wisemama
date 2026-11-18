import QuizSession from './QuizSession.jsx';
import { clothingDeck } from '../lib/quizDecks.js';
import '../styles/colors-deck.css';

export default function ClothingQuizPage({ words = [], ...props }) {
  return <QuizSession deck={clothingDeck(words)} words={words} {...props} />;
}
