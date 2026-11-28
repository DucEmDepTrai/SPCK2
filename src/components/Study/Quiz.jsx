import StudyWorkspace from "../StudyWorkspace";

export default function Quiz({ user, onBack }) {
  return <StudyWorkspace page="quiz" user={user} onBack={onBack} />;
}
