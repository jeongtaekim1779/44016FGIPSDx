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
    public class Mechanical5DDataBatchUpdateController : ControllerBase
    {
        private readonly ILogger<Mechanical5DDataBatchUpdateController> _logger;
        private readonly Mechanical5DDataService _mechanical5DDataService;

        public Mechanical5DDataBatchUpdateController(ILogger<Mechanical5DDataBatchUpdateController> logger, Mechanical5DDataService mechanical5DDataService)
        {
            _logger = logger;
            _mechanical5DDataService = mechanical5DDataService;
        }

        [Authorize]
        [HttpPost]
        public async Task<IActionResult> UpdateCompletenessData(string config)
        {
            try
            {
                // 서비스에서 제공하는 한번에 처리하는 메서드 호출
                await _mechanical5DDataService.RefreshCompletenessDataAsync(config);

                return Ok(new { message = "5D Mechanical data updated successfully." });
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
                await _mechanical5DDataService.RefreshCompletenessDataAsync(config);

                return Ok(new { message = "5D Mechanical data updated successfully." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = $"Internal server error: {ex.Message}" });
            }
        }
    }
}
