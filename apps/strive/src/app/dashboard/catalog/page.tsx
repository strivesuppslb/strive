import { CatalogManager } from "@repo/dashboard";
import {
  createCatalogGroup,
  createCatalogTerm,
  createOptionGroup,
  createOptionValue,
  deleteCatalogGroup,
  deleteCatalogTerm,
  deleteOptionGroup,
  deleteOptionValue,
  setTermFeatured,
  setTermImage,
} from "@repo/platform/actions/admin";
import { getCatalogGroups, getOptionGroups } from "@/lib/data";

export default async function CatalogPage() {
  const [groups, options] = await Promise.all([getCatalogGroups(), getOptionGroups()]);

  return (
    <>
      <div className="cms-head">
        <div>
          <h1>Catalog</h1>
          <p>Lists organize the shop. Options are the choices on a product, such as size or flavor.</p>
        </div>
      </div>
      <CatalogManager
        groups={groups}
        options={options}
        createGroup={createCatalogGroup}
        deleteGroup={deleteCatalogGroup}
        createTerm={createCatalogTerm}
        deleteTerm={deleteCatalogTerm}
        setFeatured={setTermFeatured}
        setImage={setTermImage}
        createOption={createOptionGroup}
        deleteOption={deleteOptionGroup}
        createValue={createOptionValue}
        deleteValue={deleteOptionValue}
      />
    </>
  );
}
