import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";

import { ARMP6SearchComponent } from "./arm-p6-search.component";

const routes: Routes = [{ path: "", component: ARMP6SearchComponent }];
/**
 * Defines the routes for area example
 *
 */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ARMP6SearchRoutingModule {}
