import { NgModule } from "@angular/core";
import { Routes, RouterModule } from "@angular/router";

import { ErrorPageComponent } from "./error-page.component";

const routes: Routes = [{ path: "", component: ErrorPageComponent }];
/**
 * Defines the routes for the error page
 *
 */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ErrorPageRoutingModule {}
