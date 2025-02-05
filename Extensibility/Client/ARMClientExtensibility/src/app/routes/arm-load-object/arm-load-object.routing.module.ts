import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";

import { ARMLoadObjectComponent } from "./arm-load-object.component";

const routes: Routes = [{ path: "", component: ARMLoadObjectComponent }];
/**
 * Defines the routes for area example
 *
 */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ARMLoadObjectRoutingModule {}
