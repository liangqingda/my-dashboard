import MenuContentLayout from '@/layouts/MenuContentLayout';
import StudyNotes from '@/study';

const TechStudy = () => (
  <StudyNotes scope="tech-study">
    {(layout) => <MenuContentLayout {...layout} title="技术笔记" />}
  </StudyNotes>
);

export default TechStudy;
