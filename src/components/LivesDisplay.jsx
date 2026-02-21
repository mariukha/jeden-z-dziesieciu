export default function LivesDisplay({ lives, maxLives = 3 }) {
    return (
        <div className="lives">
            {Array.from({ length: maxLives }, (_, i) => (
                <span
                    key={i}
                    className={`life ${i < lives ? 'life--on' : 'life--off'}`}
                />
            ))}
        </div>
    );
}
