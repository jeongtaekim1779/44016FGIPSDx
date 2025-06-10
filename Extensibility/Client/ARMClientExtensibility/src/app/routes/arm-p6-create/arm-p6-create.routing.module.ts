import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";

import { ARMP6CreateComponent } from "./arm-p6-create.component";

const routes: Routes = [{ path: "", component: ARMP6CreateComponent }];
/**
 * Defines the routes for area example
 *
 */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ARMP6CreateRoutingModule {}
