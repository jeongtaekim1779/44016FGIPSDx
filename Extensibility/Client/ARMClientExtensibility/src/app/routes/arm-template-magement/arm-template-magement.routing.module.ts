import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";

import { ARMTemplateManagementComponent } from "./arm-template-magement.component";

const routes: Routes = [{ path: "", component: ARMTemplateManagementComponent }];
/**
 * Defines the routes for area example
 *
 */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ARMTemplateManagementRoutingModule {}
