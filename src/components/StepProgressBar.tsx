import React from "react";
import "../styles/StepProgressBar.css";

type Step = {
    label: string;
};

type StepProgressBarProps = {
    steps: Step[];
    currentStep: number;
    // When given, every step is a button that jumps to it (the page decides
    // whether leaving the current step is allowed).
    onStepClick?: (index: number) => void;
    // Number of problems per step index, shown next to the label in words so
    // colour is not the only cue.
    issues?: Record<number, number>;
};

const issueText = (count: number) => (count === 1 ? "1 pendência" : `${count} pendências`);

const StepProgressBar: React.FC<StepProgressBarProps> = ({ steps, currentStep, onStepClick, issues = {} }) => {
    return (
        <div
            className="step-progress-container"
            style={{ ["--steps" as string]: steps.length } as React.CSSProperties}
        >
            <div className="step-progress-track">
                <div className="step-progress-background" style={{
                    left: `calc((100% / ${steps.length}) / 2)`,
                    width: `calc((100% - (100% / ${steps.length}))`,
                }} />
                <div
                    className="step-progress-filled"
                    style={{
                        left: `calc((100% / ${steps.length}) / 2)`,
                        width: `calc((100% / ${steps.length}) * ${currentStep})`,
                    }}
                />
                {steps.map((step, index) => {
                    const isCompleted = index < currentStep;
                    const isActive = index === currentStep;
                    const issueCount = issues[index] || 0;
                    const content = (
                        <>
                            <div
                                className={`step-circle ${isCompleted ? "completed" : isActive ? "active" : "future"
                                    }`}
                                aria-hidden="true"
                            >
                                {isCompleted ? (
                                    <span className="step-check">✓</span>
                                ) : isActive ? (
                                    <span className="step-dot" />
                                ) : null}
                            </div>
                            <div className="step-label">
                                {step.label}
                                {issueCount > 0 && (
                                    <span className="step-issues"> · {issueText(issueCount)}</span>
                                )}
                            </div>
                        </>
                    );

                    return (
                        <div key={index} className="step-progress-step">
                            {onStepClick ? (
                                <button
                                    type="button"
                                    className={`step-button ${isActive ? "is-active" : ""}`}
                                    aria-current={isActive ? "step" : undefined}
                                    onClick={() => onStepClick(index)}
                                >
                                    {content}
                                </button>
                            ) : (
                                content
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default StepProgressBar;
