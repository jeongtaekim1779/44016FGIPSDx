using ARMCustomAPI.Services;
using ARMCustomAPI.Services._5D;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Controllers._5D.set
{
    [ApiController]
    [Route("[controller]")]
    public class Civil5DDataBatchUpdateController : ControllerBase
    {
        private readonly ILogger<Civil5DDataBatchUpdateController> _logger;
        private readonly Civil5DDataService _civil5DDataService;

        public Civil5DDataBatchUpdateController(ILogger<Civil5DDataBatchUpdateController> logger, Civil5DDataService civil5DDataService)
        {
            _logger = logger;
            _civil5DDataService = civil5DDataService;
        }

        [Authorize]
        [HttpPost]
        public async Task<IActionResult> UpdateCivil5DData(string config)
        {
            try
            {
                // 서비스에서 제공하는 한번에 처리하는 메서드 호출
                await _civil5DDataService.RefreshCivil5DDataAsync(config);

                return Ok(new { message = "5D Civil data updated successfully." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = $"Internal server error: {ex.Message}" });
            }
        }

        [AllowAnonymous]
        [HttpPost("public")]
        public async Task<IActionResult> UpdateCivil5DDataByScheduler(string config)
        {
            try
            {
                // 서비스에서 제공하는 한번에 처리하는 메서드 호출
                await _civil5DDataService.RefreshCivil5DDataAsync(config);

                return Ok(new { message = "5D Civil data updated successfully." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = $"Internal server error: {ex.Message}" });
            }
        }
    }
}
