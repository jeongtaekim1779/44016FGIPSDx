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
    public class SteelStructure5DDataBatchUpdateController : ControllerBase
    {
        private readonly ILogger<SteelStructure5DDataBatchUpdateController> _logger;
        private readonly SteelStructure5DDataService _steelStructure5DDataService;

        public SteelStructure5DDataBatchUpdateController(ILogger<SteelStructure5DDataBatchUpdateController> logger, SteelStructure5DDataService steelStructure5DDataService)
        {
            _logger = logger;
            _steelStructure5DDataService = steelStructure5DDataService;
        }

        [Authorize]
        [HttpPost]
        public async Task<IActionResult> UpdateCompletenessData(string config)
        {
            try
            {
                // 서비스에서 제공하는 한번에 처리하는 메서드 호출
                await _steelStructure5DDataService.RefreshCompletenessDataAsync(config);

                return Ok(new { message = "5D Steel Structure data updated successfully." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = $"Internal server error: {ex.Message}" });
            }
        }

        [AllowAnonymous]
        [HttpPost("public")]
        public async Task<IActionResult> UpdateCompletenessDataByScheduler(string config)
        {
            try
            {
                // 서비스에서 제공하는 한번에 처리하는 메서드 호출
                await _steelStructure5DDataService.RefreshCompletenessDataAsync(config);

                return Ok(new { message = "5D Steel Structure updated successfully." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = $"Internal server error: {ex.Message}" });
            }
        }
    }
}
