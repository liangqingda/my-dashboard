import MenuContentLayout from '@/layouts/MenuContentLayout';
import StudyNotes from '@/study';

const EnglishGrammar = () => (
  <StudyNotes scope="english-grammar">
    {(layout) => <MenuContentLayout {...layout} title="英语语法讲解" />}
  </StudyNotes>
);

export default EnglishGrammar;
