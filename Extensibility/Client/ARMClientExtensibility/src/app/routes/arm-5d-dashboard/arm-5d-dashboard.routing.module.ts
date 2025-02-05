import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";

import { ARM5DDashboardComponent } from "./arm-5d-dashboard.component";

const routes: Routes = [{ path: "", component: ARM5DDashboardComponent }];
/**
 * Defines the routes for area example
 *
 */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ARM5DDashboardRoutingModule {}
