import { useQuestions } from '../hooks/useQuestions';

export default function QuestionPanel({ hidden }) {
    const { question } = useQuestions();

    if (!question) {
        return <div className="qpanel" />;
    }

    if (hidden) {
        return <div className="qpanel" />;
    }

    return (
        <div className="qpanel">
            <div className="qp-header">
                <span className="qp-cat">{question.cat}</span>
            </div>
            <p className="qp-question">{question.q}</p>
            <div className="qp-answer-box qp-answer-box--visible">
                <p className="qp-answer">{question.a}</p>
            </div>
        </div>
    );
}
