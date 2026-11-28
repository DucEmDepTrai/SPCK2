import StudyWorkspace from "../StudyWorkspace";

// Quiz tái sử dụng StudyWorkspace để dùng chung luồng tạo câu hỏi, chấm điểm và lưu kết quả.
export default function Quiz({ user, onBack }) {
  return <StudyWorkspace page="quiz" user={user} onBack={onBack} />;
}
