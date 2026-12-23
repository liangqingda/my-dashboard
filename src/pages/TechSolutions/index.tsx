import MenuContentLayout from '@/layouts/MenuContentLayout';
import TechRecords from '@/tech/records';

const TechSolutions = () => (
  <TechRecords directory="solutions">
    {(layout) => <MenuContentLayout {...layout} title="技术解决方案" />}
  </TechRecords>
);

export default TechSolutions;
