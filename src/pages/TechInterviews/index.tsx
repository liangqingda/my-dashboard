import MenuContentLayout from '@/layouts/MenuContentLayout';
import TechRecords from '@/tech/records';

const TechInterviews = () => (
  <TechRecords directory="interviews">
    {(layout) => <MenuContentLayout {...layout} title="技术面试题" />}
  </TechRecords>
);

export default TechInterviews;
