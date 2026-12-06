import { PujaEditor } from "../../_ui/PujaEditor";

type Props = { params: Promise<{ id: string }> };

export default async function Page({ params }: Props) {
  const { id } = await params;
  return <PujaEditor id={id} />;
}
