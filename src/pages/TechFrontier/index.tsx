import MenuContentLayout from '@/layouts/MenuContentLayout';
import TechRecords from '@/tech/records';

const TechFrontier = () => (
  <TechRecords directory="frontier">
    {(layout) => <MenuContentLayout {...layout} title="技术前沿动态" />}
  </TechRecords>
);

export default TechFrontier;
